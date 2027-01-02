await window.SouthstarLanguage?.ready;
import { coreRequest as api } from "./shared/core-api.js?v=southstabr-core-api-v20";
import { formatFinanceCapacity } from "./shared/finance-capacity-presentation.mjs?v=finance-capacity-r1";
const interfaceLocale=()=>window.SouthstarLanguage?.getLanguage()||document.documentElement.lang||"en-CA";
let financeCapacityIndicator = null;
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
  const values=[["ACCOUNT TYPE",typeLabel],["FAMILY OWNER",owner],["GUEST PLACES · OWNER EXCLUDED",type==="family_owner"?(account.guestCount||0)+" / "+(account.guestLimit||0):type==="family_guest"?"Managed by the family owner":"Not applicable"],["PERMISSIONS",Array.isArray(account.permissions)&&account.permissions.length?account.permissions.join(", "):type==="family_owner"?"Owner-managed":"Individual access"]];
  for(const [label,value] of values){const item=document.createElement("div");item.className="account-context-item";const key=document.createElement("span");key.textContent=label;const content=document.createElement("strong");content.textContent=value;item.append(key,content);details.append(item);}
 }
 const state=document.querySelector("#account-commercial-state");
 if(state){
  const pending=Number(account.pendingChargeCount||0);
  const warningSummary=account.warningsCountAvailable===false
   ?"Warning count could not be verified."
   :Number(account.warningsCount||0)+" recorded warning(s).";
  const checkout=profile.pendingCheckout?"A payment checkout is awaiting confirmation.":"No pending membership checkout.";
  state.textContent=checkout+" "+pending+" outstanding additional charge(s). "+warningSummary;
  const pendingCheckout=profile.pendingCheckout;
  if(pendingCheckout?.checkout_url){
   const link=document.createElement("a");
   link.className="commercial-link";
   link.href=pendingCheckout.checkout_url;
   link.target="_blank";
   link.rel="noopener noreferrer";
   link.textContent=pendingCheckout.provider_invoice_id?"Open overdue Stripe invoice":"Continue secure checkout";
   state.append(" ",link);
  }
 }
}

function renderRenewalNotice(profile){
 const notice=document.querySelector("#renewal-notice");
 const title=document.querySelector("#renewal-notice-title");
 const detail=document.querySelector("#renewal-notice-detail");
 const link=document.querySelector("#renewal-notice-link");
 if(!notice||!title||!detail||!link)return;
 notice.hidden=true;
 const accountType=profile?.user?.accountType||profile?.account?.type||"individual";
 if(accountType==="family_guest"||profile?.access?.status!=="active")return;
 const pending=profile?.pendingCheckout;
 const end=Date.parse(profile?.subscription?.current_period_end||"");
 if(pending?.checkout_url){
  title.textContent=interfaceLocale().startsWith("pt")?"Há um pagamento de renovação aguardando conclusão.":interfaceLocale().startsWith("es")?"Hay un pago de renovación pendiente.":"A renewal payment is waiting for completion.";
  detail.textContent=interfaceLocale().startsWith("pt")?"O acesso atual continua válido até a data já paga. Conclua o checkout existente para evitar um novo pedido.":interfaceLocale().startsWith("es")?"El acceso actual sigue vigente hasta la fecha pagada. Completa el pago existente para evitar otro pedido.":"Your current access remains valid through the paid-through date. Complete the existing checkout to avoid creating another order.";
  link.textContent=interfaceLocale().startsWith("pt")?"Continuar pagamento →":interfaceLocale().startsWith("es")?"Continuar pago →":"Continue payment →";
  link.href="/renewal/";
  notice.hidden=false;
  return;
 }
 if(!Number.isFinite(end))return;
 const remaining=end-Date.now();
 if(remaining<=0||remaining>7*86400000)return;
 const days=Math.max(1,Math.ceil(remaining/86400000));
 const locale=interfaceLocale();
 if(locale.startsWith("pt")){
  title.textContent=remaining<=86400000?"Seu plano termina em menos de 24 horas.":"Seu plano termina em "+days+" "+(days===1?"dia.":"dias.");
  detail.textContent="Você já pode renovar. O novo período começa depois do tempo que já foi pago, sem perder os dias restantes.";
  link.textContent="Renovar plano →";
 }else if(locale.startsWith("es")){
  title.textContent=remaining<=86400000?"Tu plan termina en menos de 24 horas.":"Tu plan termina en "+days+" "+(days===1?"día.":"días.");
  detail.textContent="Ya puedes renovar. El nuevo período comienza después del tiempo ya pagado, sin perder los días restantes.";
  link.textContent="Renovar plan →";
 }else{
  title.textContent=remaining<=86400000?"Your plan ends in less than 24 hours.":"Your plan ends in "+days+" "+(days===1?"day.":"days.");
  detail.textContent="You can renew now. The next period starts after the time already paid for, so you will not lose the remaining days.";
  link.textContent="Renew plan →";
 }
 link.href="/renewal/";
 notice.hidden=false;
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
  const period=subscription.billing_mode==="stripe_subscription"?"per month":accessDays>0?"per "+accessDays+" days":"per 30 days";
 const isValid=subscription.status==="active"&&(!subscription.current_period_end||new Date(subscription.current_period_end)>new Date());
 name.textContent=subscription.plan_name||"SOUTHSTAR plan";price.textContent=amount+" "+period;
 status.textContent=isValid?"Active":subscription.status==="active"?"Expired":subscription.status;
 cycle.textContent=accessDays>0?accessDays+" days":"30 days";
 end.textContent=fmtDate(subscription.current_period_end);
 note.classList.toggle("is-complimentary",isValid&&subscription.grant_type==="complimentary");
 note.textContent=isValid
  ?subscription.grant_type==="complimentary"
    ?"Complimentary test access is active until the date shown. No payment has been collected; renew manually after the trial period."
    :subscription.billing_mode==="stripe_subscription"
      ?"Your Stripe subscription renews monthly. The next invoice date is shown in Plan Control. A failed or unpaid invoice suspends contracted-area access until payment is confirmed."
      :"Your 30-day membership stays active until the date shown. Renew manually with a new one-time payment after that date. Automatic monthly billing is not active."
   :subscription.status==="past_due"
    ?"Your recurring invoice is unpaid. The Dashboard remains available so you can open the invoice and resolve the payment. Contracted areas remain unavailable until Stripe confirms payment."
    :"Your 30-day membership has ended. Complete a new payment to restore access.";
 if(Number(subscription.current_plan_price_cents??subscription.price_cents)!==Number(subscription.price_cents)){
  note.textContent+=" The amount shown above is the historical price for this subscription period. The current listed price is "+listedAmount+"; it applies to a new checkout.";
 }
 heroPlan.textContent=subscription.plan_name||"SOUTHSTAR";heroPeriod.textContent=period.toUpperCase();
}
function configureSystem(cardId,statusId,systemCode,path,allowed,areaStates){
 const card=document.querySelector(cardId),status=document.querySelector(statusId);
 if(!card||!status)return;
 const operational=areaStates.get(systemCode);
 const hasAccess=allowed.has(systemCode);
 const locale=String(document.documentElement.lang||"en-CA").toLowerCase();
 const labels=locale.startsWith("pt")
  ?{included:"ACESSO INCLUÍDO",plan:"NÃO INCLUÍDO NO PLANO",family:"DESATIVADO PELA FAMÍLIA",outage:"TEMPORARIAMENTE INDISPONÍVEL",unknown:"DISPONIBILIDADE NÃO VERIFICADA"}
  :locale.startsWith("es")
   ?{included:"ACCESO INCLUIDO",plan:"NO INCLUIDO EN EL PLAN",family:"DESACTIVADO POR LA FAMILIA",outage:"NO DISPONIBLE TEMPORALMENTE",unknown:"DISPONIBILIDAD SIN VERIFICAR"}
   :{included:"ACCESS INCLUDED",plan:"NOT INCLUDED IN PLAN",family:"DISABLED BY FAMILY",outage:"TEMPORARILY UNAVAILABLE",unknown:"AVAILABILITY UNVERIFIED"};
 let disabledReason="";
 if(operational&&operational.familyAllowed===false)disabledReason=operational.statusMessage||labels.family;
 else if(operational&&operational.available===false)disabledReason=operational.statusMessage||labels.outage;
 else if(!profileAreaStatusVerified&&hasAccess===false)disabledReason=labels.unknown;
 else if(!operational&&hasAccess===false)disabledReason=labels.plan;
 status.textContent=operational?.familyAllowed===false?labels.family:
  operational?.available===false?labels.outage:
  hasAccess?labels.included:disabledReason||labels.plan;
 const permitted=hasAccess&&(!operational||operational.available===true);
 if(!permitted){
  card.classList.add("is-locked");
  card.setAttribute("aria-disabled","true");
  card.removeAttribute("href");
  card.tabIndex=-1;
  if(disabledReason)card.title=disabledReason;
  return;
 }
 card.classList.remove("is-locked");
 card.removeAttribute("aria-disabled");
 card.title=operational?.statusMessage||"";
 card.addEventListener("click",async event=>{
  event.preventDefault();
  try{await api("/activity/access",{method:"POST",body:JSON.stringify({accessKey:operational?.access_key||"southstabr.area."+systemCode.toLowerCase()+".access",systemCode})});}
  catch(error){
   const unavailable=error.status===503||error.code==="area_temporarily_unavailable";
   status.textContent=unavailable?labels.outage:(error.message||labels.plan);
   card.classList.add("is-locked");card.setAttribute("aria-disabled","true");card.removeAttribute("href");card.tabIndex=-1;
   return;
  }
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
 setState("account","partial","Checking","Identity and session services are being verified by Obsidian.");
 try{
  const health=await api("/health");
  const identityReady=health.ok===true&&health.scope==="d1_identity_and_session_ingress"&&health.providers?.accounts==="ready";
  const customerRoutesReady=health.status==="ready"&&health.providers?.legacyCoreRoutes==="ready";
  setState(
   "account",
   customerRoutesReady?"complete":"partial",
   identityReady?"Identity & sessions ready":"Not fully verified",
   identityReady
    ?"Obsidian confirms D1 #7 for migrated identity and session operations. Family management, billing and remaining customer routes are still marked as migration pending and are not yet fully verified."
    :"Obsidian could not confirm the D1 #7 identity and session provider. Customer access remains unverified."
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
  const capacityPriority={normal:0,attention:1,recovering:2,pressure:3,critical:4};
  const capacityCandidates=results.map(item=>item.capacity).filter(item=>item&&typeof item==="object");
  const capacity=capacityCandidates.sort((left,right)=>
   (capacityPriority[right.state]??-1)-(capacityPriority[left.state]??-1)||
   Number(right.loadScore||0)-Number(left.loadScore||0)
  )[0]||null;
  const capacityNode=document.querySelector("#storage-finance-capacity");
  if(capacityNode){
   const presentation=formatFinanceCapacity(capacity,interfaceLocale());
   capacityNode.dataset.capacityState=presentation.state;
   capacityNode.hidden=false;
   if(presentation.state==="unknown"){
    financeCapacityIndicator?.destroy();
    financeCapacityIndicator=null;
    capacityNode.textContent=presentation.text;
   }else{
    const visualState=presentation.state==="normal"?"normal":presentation.state==="critical"?"blocked":"regulated";
    const estrela=window.SouthstabrEstrela;
    if(typeof estrela?.renderCapacityIndicator==="function"){
     if(!financeCapacityIndicator||!financeCapacityIndicator.element.isConnected){
      capacityNode.replaceChildren();
      financeCapacityIndicator=estrela.renderCapacityIndicator(capacityNode,{area:"Finance",state:visualState,label:presentation.text});
     }else financeCapacityIndicator.update(visualState,presentation.text);
    }else capacityNode.textContent=presentation.text;
   }
  }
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
function commercialPlanEditor(plan,onSaved,systemCatalog=[],areaCatalog=[]){
 const form=commercialNode("form","commercial-policy-form commercial-plan-editor"),existing=Boolean(plan?.id),fields={},includedRows=[];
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
 add("Additional guest accounts (owner excluded)","familySeats","number",values.familySeats,{required:true,min:0,max:20,step:1});
 add("Display order","sortOrder","number",values.sortOrder,{required:true,min:0,max:9999,step:1});
 add("Active plan","isActive","checkbox",values.isActive);
 add("Available for purchase","isPurchasable","checkbox",values.isPurchasable);
 const accessField=commercialNode("fieldset","commercial-system-access");
 accessField.append(commercialNode("legend","","Area access keys included in this plan"));
 const existingAreas=new Map((plan?.area_entitlements||[]).map(item=>[item.code,item]));
 const selectedSystems=new Set(Array.isArray(plan?.system_codes)?plan.system_codes:[]);
 for(const system of systemCatalog||[]){
  const area=existingAreas.get(system.code);
  const row=commercialNode("div","commercial-area-entitlement-editor");
  const label=commercialNode("label","commercial-system-option");
  const input=commercialNode("input","");input.type="checkbox";input.value=system.code;input.checked=selectedSystems.has(system.code);
  const copy=commercialNode("div","commercial-area-entitlement-copy");
  copy.append(commercialNode("strong","",system.name+" ("+system.code+")"),commercialNode("code","",system.access_key||"Missing access key"));
  if(system.description)copy.append(commercialNode("small","",system.description));
  label.append(input,copy);
  const configLabel=commercialNode("label","commercial-field-wrap commercial-area-config");
  configLabel.append(commercialNode("span","commercial-field-label","Structured entitlements JSON"));
  const config=commercialNode("textarea","commercial-field commercial-area-entitlements");
  config.rows=3;config.spellcheck=false;config.value=JSON.stringify(area?.entitlements||system.entitlement_template||{capabilities:["read","write"],limits:{},features:{}},null,2);
  configLabel.append(config);row.append(label,configLabel);accessField.append(row);
  includedRows.push({input,system,config});
 }
 if(!systemCatalog.length)accessField.append(commercialNode("p","commercial-detail","No registered product areas are available."));
 accessField.append(commercialNode("p","commercial-detail","Each selected area grants its stable access key. The JSON can hold capabilities, limits and feature-specific settings; guest restrictions are applied on top of this plan entitlement."));
 form.append(accessField);
 const actions=commercialNode("div","commercial-actions"),save=commercialNode("button","commercial-button","Save plan"),close=commercialNode("button","commercial-button is-secondary","Close");
 save.type="submit";close.type="button";close.addEventListener("click",()=>form.remove());actions.append(save,close);form.append(actions);
 form.addEventListener("submit",async event=>{
  event.preventDefault();save.disabled=true;
  const body=Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node.type==="checkbox"?node.checked:node.value]));
  body.priceCents=Number(fields.priceCents.value);body.familySeats=Number(fields.familySeats.value);body.sortOrder=Number(fields.sortOrder.value);
  body.isActive=fields.isActive.checked;body.isPurchasable=fields.isPurchasable.checked;
  body.includedSystems=includedRows.filter(item=>item.input.checked).map(item=>item.system.code);
  try{
   body.includedAreas=includedRows.filter(item=>item.input.checked).map(item=>{
    let entitlements;
    try{entitlements=JSON.parse(item.config.value);}catch{throw new Error("Entitlements JSON is invalid for "+item.system.name+".");}
    if(!entitlements||typeof entitlements!=="object"||Array.isArray(entitlements))throw new Error("Entitlements for "+item.system.name+" must be a JSON object.");
    return {code:item.system.code,accessKey:item.system.access_key,entitlements};
   });
  }catch(error){
   const status=document.querySelector("#commercial-status");if(status)status.textContent=error.message;
   save.disabled=false;return;
  }
  body.billingInterval="monthly";body.currency="BRL";
  if(existing)body.planId=plan.id;
  try{await commercialPost("/commercial/plans/save",body);await onSaved();form.remove();}
  catch(error){const status=document.querySelector("#commercial-status");if(status)status.textContent=error.message||"The plan could not be saved.";save.disabled=false;}
 });
 return form;
}

function renderCommercial(data){
 const status=document.querySelector("#commercial-status"),current=document.querySelector("#commercial-current"),catalogue=document.querySelector("#commercial-catalogue"),payments=document.querySelector("#commercial-payments"),history=document.querySelector("#commercial-plan-history"),charges=document.querySelector("#commercial-charges"),warnings=document.querySelector("#commercial-warnings"),admin=document.querySelector("#commercial-admin");
 if(!status||!current||!catalogue||!payments||!history||!charges||!warnings)return;
 const subscription=data.subscription;
 const activeRestriction=(data.restrictions||[]).find(item=>item.state==="active"&&(!item.expires_at||new Date(item.expires_at)>new Date()));
 status.textContent=activeRestriction
  ?(activeRestriction.restriction_type==="family_guest_review"
    ?"Your guest identity remains restricted. Family guests are not charged a separate penalty; the principal account controls guest access."
    :activeRestriction.owner_user_id&&activeRestriction.owner_user_id!==data.account?.userId
      ?"The principal Family account is restricted. Contracted areas are also unavailable to its dependent guest identities."
      :"Your dashboard remains available. Contracted areas are restricted while this account resolves "+(activeRestriction.restriction_type==="penalty_pending"?"an unpaid plan-priced policy charge.":"a temporary 24-hour restriction."))
  :data.stripeCheckoutAvailable?"Plan records are connected. Secure checkout is available only where a plan and its published policy allow it.":"Plan records and history are available. Secure Stripe API checkout is not configured; no new payment can be started.";
 current.replaceChildren();
 if(subscription){
  const card=commercialNode("article","commercial-summary-card");card.append(commercialNode("span","commercial-kicker","CURRENT MEMBERSHIP"),commercialNode("strong","commercial-value",subscription.plan_name||"Southstabr plan"),commercialNode("span","commercial-detail",commercialMoney(subscription.price_cents,subscription.currency)+" · "+(subscription.status||"unknown")),commercialNode("span","commercial-detail","Access ends "+fmtDate(subscription.current_period_end)));
  if(subscription.next_billing_at)card.append(commercialNode("span","commercial-detail","Next billing date · "+fmtDate(subscription.next_billing_at)+(subscription.billing_day?" · day "+subscription.billing_day:"")+(subscription.billing_timezone?" ("+subscription.billing_timezone+")":"")));
  card.append(commercialNode("span","commercial-detail",subscription.billing_mode==="stripe_subscription"?"Automatic monthly billing · Stripe subscription":"Manual renewal · automatic monthly collection is not active for this membership"));
  const lastPayment=(data.payments||[]).find(item=>item.status==="approved"||item.status==="paid");
  if(lastPayment)card.append(commercialNode("span","commercial-detail","Last confirmed payment · "+commercialMoney(lastPayment.amount_cents,lastPayment.currency)+" · "+fmtDate(lastPayment.payment_confirmed_at||lastPayment.paid_at||lastPayment.created_at)));
  current.append(card);
 }else current.append(commercialNode("p","commercial-empty","No membership subscription is recorded for this account."));
 catalogue.replaceChildren();const activePlanId=subscription?.plan_id||"";
 for(const plan of data.catalogue||[]){
  const card=commercialNode("article","commercial-plan-card"),top=commercialNode("div","commercial-plan-top");
  top.append(commercialNode("strong","",plan.name),commercialNode("span",plan.is_active&&plan.is_purchasable?"commercial-state is-open":"commercial-state",!plan.is_active?"INACTIVE":plan.is_purchasable?"AVAILABLE":"NOT AVAILABLE"));
  card.append(top,commercialNode("p","commercial-plan-price",commercialMoney(plan.price_cents,plan.currency)+" / month"));
  if(plan.description)card.append(commercialNode("p","commercial-detail",plan.description));
  const includedNames=(data.systemCatalog||[]).filter(system=>(plan.system_codes||[]).includes(system.code)).map(system=>system.name);
  card.append(commercialNode("p","commercial-detail",(plan.system_codes||[]).length+" areas included"+(includedNames.length?" · "+includedNames.join(", "):"")));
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
      commercialNode("span","commercial-detail","First scheduled monthly billing date · "+fmtDate(preview.firstRecurringAt)+" · day "+preview.billingDay+" ("+preview.billingTimezone+")"),
      commercialNode("span","commercial-detail","The final date is confirmed when the initial payment settles. The following calendar month has no recurring monthly charge. The initial payment includes the destination plan and its separate 50% change fee."),
      commercialNode("span","commercial-detail","Automatic recurring collection is not currently configured. The scheduled billing date is a reminder for a new payment, not an authorisation for automatic bank debit.")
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
   edit.addEventListener("click",()=>{const open=card.querySelector(".commercial-plan-editor");if(open){open.remove();return;}card.append(commercialPlanEditor(plan,loadCommercial,data.systemCatalog||[],data.areaCatalog||[]));});
   actions.append(edit);
  }
  card.append(actions);catalogue.append(card);
 }
 payments.replaceChildren();
 if(!(data.payments||[]).length)payments.append(commercialNode("p","commercial-empty","No membership payments recorded."));
 for(const payment of data.payments||[]){
  const row=commercialNode("article","commercial-record");
  const label=payment.status==="approved"||payment.status==="paid"?"Confirmed membership payment":payment.status==="pending"?"Payment awaiting confirmation":"Membership payment · "+String(payment.status||"unknown");
  row.append(commercialNode("strong","",label),commercialNode("span","commercial-detail",commercialMoney(payment.amount_cents,payment.currency)+" · "+(payment.provider||"Payment provider")));
  if(payment.provider_invoice_id)row.append(commercialNode("span","commercial-detail","Stripe invoice · "+payment.provider_invoice_id));
  if(payment.payment_confirmed_at||payment.paid_at||payment.created_at)row.append(commercialNode("time","commercial-detail",fmtTime(payment.payment_confirmed_at||payment.paid_at||payment.created_at)));
  if(payment.provider_receipt_url){const receipt=commercialNode("a","commercial-link",payment.status==="pending_review"?"Open invoice to resolve":"Open payment receipt");receipt.href=payment.provider_receipt_url;receipt.target="_blank";receipt.rel="noopener noreferrer";row.append(receipt);}
  payments.append(row);
 }
 history.replaceChildren();
 if(!(data.planChanges||[]).length)history.append(commercialNode("p","commercial-empty","No plan changes recorded."));
 for(const change of data.planChanges||[]){
  const row=commercialNode("article","commercial-record");
  const state=({requested:"Requested",awaiting_confirmation:"Awaiting confirmation",awaiting_payment:"Awaiting payment",completed:"Completed",cancelled:"Cancelled",expired:"Expired"})[change.status]||change.status;
  row.append(commercialNode("strong","",change.requested_plan_name+" · "+state));
  if(Number.isSafeInteger(Number(change.initial_plan_amount_cents))&&Number(change.initial_plan_amount_cents)>0&&Number.isSafeInteger(Number(change.fee_amount_cents))&&Number.isSafeInteger(Number(change.initial_total_amount_cents))){
   row.append(commercialNode("span","commercial-detail","Initial plan "+commercialMoney(change.initial_plan_amount_cents,change.fee_currency)+" + 50% fee "+commercialMoney(change.fee_amount_cents,change.fee_currency)+" = "+commercialMoney(change.initial_total_amount_cents,change.fee_currency)));
  }else if(change.fee_amount_cents)row.append(commercialNode("span","commercial-detail","Change fee · "+commercialMoney(change.fee_amount_cents,change.fee_currency)));
  if(change.first_recurring_at)row.append(commercialNode("span","commercial-detail","First scheduled billing date · "+fmtDate(change.first_recurring_at)+" · day "+change.billing_day));
  row.append(commercialNode("time","commercial-detail",fmtTime(change.completed_at||change.created_at)));
  history.append(row);
 }
 charges.replaceChildren();if(!(data.charges||[]).length)charges.append(commercialNode("p","commercial-empty","No additional charges or penalties recorded."));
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
   const detail=restriction.restriction_type==="temporary_24h"
    ?"Contracted product areas are restricted for the published 24-hour period. Your Dashboard, account security, payments and contest remain available."
    :restriction.restriction_type==="family_guest_review"
      ?"This Family guest identity is restricted by the account-sharing policy. No separate guest penalty is created; the principal account holder manages this guest profile."
      :restriction.owner_user_id&&restriction.owner_user_id!==data.account?.userId
        ?"The principal Family account has an unpaid policy charge. Its dependent guest identities remain restricted until the principal charge is paid or the contest is accepted."
        :"Contracted product areas remain restricted until the plan-priced penalty is confirmed as paid or the contest is accepted.";
   warnings.append(commercialNode("article","commercial-record",detail+" · "+(restriction.expires_at?"Until "+fmtDate(restriction.expires_at):"Payment pending")));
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
   const contestStage=contest.review_stage||"awaiting_admin";
   const contestLabel=contest.status==="accepted"?"Accepted by Obsidian":
    contest.status==="rejected"&&contest.admin_decision==="reject_customer"?"Rejected by the administrator":
    contest.status==="rejected"?"Rejected by Obsidian":
    contestStage==="awaiting_obsidian"?"Administrator proposed acceptance · Obsidian review pending":
    "Submitted · waiting for administrator queue release";
   row.append(commercialNode("span","commercial-detail","Contest · "+contestLabel));
   if(contest.status==="pending"&&contestStage==="awaiting_admin"){
    row.append(commercialNode("span","commercial-detail","The request is saved. It becomes visible in the administrator console after a protected delay of up to 24 hours."));
   }else if(contest.status==="pending"&&contestStage==="awaiting_obsidian"){
    row.append(commercialNode("span","commercial-detail","The administrator supports your objection. Obsidian is independently checking the original event, warning history, policy and written proposal. This is not a final decision yet."));
   }else if(contest.status==="accepted"){
    row.append(commercialNode("span","commercial-detail","The occurrence and its warnings were withdrawn. Any unpaid related penalty was cancelled. A previously paid amount, if any, is handled through a separate refund review."));
   }else if(contest.status==="rejected"){
    row.append(commercialNode("span","commercial-detail","The contest was rejected. A valid plan-priced penalty remains due where one was lawfully issued."));
   }
   if(contest.reason)row.append(commercialNode("span","commercial-detail","Your statement · "+contest.reason));
   if(contest.resolution_note)row.append(commercialNode("span","commercial-detail","Decision record · "+contest.resolution_note));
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
  addPlan.addEventListener("click",()=>{if(admin.querySelector(".commercial-new-plan"))return;const form=commercialPlanEditor(null,loadCommercial,data.systemCatalog||[],data.areaCatalog||[]);form.classList.add("commercial-new-plan");admin.append(form);});
  admin.append(addPlan);

  admin.append(commercialNode("h4","","Area keys, metadata and operational state"));
  admin.append(commercialNode("p","commercial-detail","Every product area has one stable access key. Plans grant selected keys; Family owners can deny individual keys for guests. Operational status is global and overrides every plan without deleting its entitlement."));
  const bulkForm=commercialNode("form","commercial-policy-form area-bulk-operations");
  bulkForm.append(commercialNode("h5","","Global capacity and availability control"));
  const bulkState=commercialNode("select","commercial-field");
  for(const [value,label] of [["available","Available"],["degraded","Degraded · read-only by default"],["maintenance","Maintenance"],["offline","Offline"],["capacity_limited","Capacity defence · suspend all areas"]]){
   const option=commercialNode("option","",label);option.value=value;bulkState.append(option);
  }
  const bulkMessage=commercialNode("input","commercial-field");bulkMessage.type="text";bulkMessage.maxLength=500;bulkMessage.placeholder="Status message shown to users";
  const bulkApply=commercialNode("button","commercial-button is-secondary","Apply to all areas");bulkApply.type="submit";
  bulkForm.append(commercialNode("label","commercial-field-wrap"),bulkState,bulkMessage,bulkApply);
  bulkForm.addEventListener("submit",async event=>{
   event.preventDefault();bulkApply.disabled=true;
   try{
    await commercialPost("/commercial/areas/operations",{scope:"all",operationalState:bulkState.value,statusMessage:bulkMessage.value.trim(),reasonCode:bulkState.value==="capacity_limited"?"capacity_defence":"global_admin_override"});
    status.textContent="Global area operation state was updated across every plan.";await loadCommercial();
   }catch(error){status.textContent=error.message||"Global area operation state could not be updated.";bulkApply.disabled=false;}
  });
  admin.append(bulkForm);

  const capacityForm=commercialNode("form","commercial-policy-form area-capacity-policy");
  capacityForm.append(commercialNode("h5","","Automatic capacity-defence thresholds"));
  capacityForm.append(commercialNode("p","commercial-detail","Thresholds are stored in DIRECTORY with hysteresis and cooldown. Automatic activation remains disabled until a trusted service-metrics source is connected."));
  const capacityScope=commercialNode("select","commercial-field");
  const globalScope=commercialNode("option","","All areas (global)");globalScope.value="*";capacityScope.append(globalScope);
  for(const area of data.areaCatalog||[]){const option=commercialNode("option","",area.display_name+" · "+area.access_key);option.value=area.access_key;capacityScope.append(option);}
  const capacityWindow=commercialNode("input","commercial-field");capacityWindow.type="number";capacityWindow.min=5;capacityWindow.max=3600;capacityWindow.step=1;capacityWindow.value=60;capacityWindow.required=true;
  const triggerWindows=commercialNode("input","commercial-field");triggerWindows.type="number";triggerWindows.min=1;triggerWindows.max=20;triggerWindows.value=3;
  const recoveryWindows=commercialNode("input","commercial-field");recoveryWindows.type="number";recoveryWindows.min=1;recoveryWindows.max=50;recoveryWindows.value=5;
  const cooldown=commercialNode("input","commercial-field");cooldown.type="number";cooldown.min=0;cooldown.max=86400;cooldown.value=300;
  const targetState=commercialNode("select","commercial-field");
  for(const [value,label] of [["capacity_limited","Capacity defence"],["degraded","Degraded"],["maintenance","Maintenance"]]){const option=commercialNode("option","",label);option.value=value;targetState.append(option);}
  const triggerPolicy=commercialNode("textarea","commercial-field");triggerPolicy.rows=4;triggerPolicy.spellcheck=false;
  triggerPolicy.value=JSON.stringify({requests_per_minute:null,active_sessions:null,queue_depth:null,error_rate_percent:null},null,2);
  const recoveryPolicy=commercialNode("textarea","commercial-field");recoveryPolicy.rows=4;recoveryPolicy.spellcheck=false;
  recoveryPolicy.value=JSON.stringify({requests_per_minute:null,active_sessions:null,queue_depth:null,error_rate_percent:null},null,2);
  const capacityPolicyMap=new Map((data.areaCapacityPolicies||[]).map(item=>[item.scope_key,item]));
  const capacityLoad=()=>{
   const policy=capacityPolicyMap.get(capacityScope.value);
   capacityWindow.value=policy?.sample_window_seconds??60;
   triggerWindows.value=policy?.consecutive_trigger_windows??3;
   recoveryWindows.value=policy?.consecutive_recovery_windows??5;
   cooldown.value=policy?.cooldown_seconds??300;
   targetState.value=policy?.target_state||"capacity_limited";
   triggerPolicy.value=JSON.stringify(policy?.trigger_policy||{requests_per_minute:null,active_sessions:null,queue_depth:null,error_rate_percent:null},null,2);
   recoveryPolicy.value=JSON.stringify(policy?.recovery_policy||{requests_per_minute:null,active_sessions:null,queue_depth:null,error_rate_percent:null},null,2);
  };
  capacityScope.addEventListener("change",capacityLoad);capacityLoad();
  const capFields=[["Scope",capacityScope],["Sample window (seconds)",capacityWindow],["Consecutive trigger windows",triggerWindows],["Consecutive recovery windows",recoveryWindows],["Cooldown (seconds)",cooldown],["Target operational state",targetState],["Trigger thresholds JSON",triggerPolicy],["Recovery thresholds JSON",recoveryPolicy]];
  capacityForm.append(commercialNode("p","commercial-detail","Metric keys: requests_per_minute, active_sessions, queue_depth and error_rate_percent. Set unavailable metrics to null. Policies remain disabled until a trusted evaluator is integrated."));
  for(const [label,input] of capFields){const wrap=commercialNode("label","commercial-field-wrap");wrap.append(commercialNode("span","commercial-field-label",label),input);capacityForm.append(wrap);}
  const capSave=commercialNode("button","commercial-button is-secondary","Save capacity thresholds");capSave.type="submit";capacityForm.append(capSave);
  capacityForm.addEventListener("submit",async event=>{
   event.preventDefault();capSave.disabled=true;
   try{
    await commercialPost("/commercial/areas/capacity/save",{
     scopeKey:capacityScope.value,enabled:false,sampleWindowSeconds:Number(capacityWindow.value),
     triggerPolicy:JSON.parse(triggerPolicy.value),recoveryPolicy:JSON.parse(recoveryPolicy.value),
     consecutiveTriggerWindows:Number(triggerWindows.value),consecutiveRecoveryWindows:Number(recoveryWindows.value),
     cooldownSeconds:Number(cooldown.value),targetState:targetState.value
    });
    status.textContent="Capacity thresholds saved in DIRECTORY. Automatic activation is still disabled.";await loadCommercial();
   }catch(error){status.textContent=error.message||"Capacity thresholds could not be saved.";capSave.disabled=false;}
  });
  admin.append(capacityForm);

  const createAreaForm=commercialNode("form","commercial-policy-form commercial-area-create");
  createAreaForm.append(commercialNode("h5","","Register a new product area"));
  const createFields={};
  const addAreaField=(label,key,type,value,attrs={})=>{
   const wrap=commercialNode("label","commercial-field-wrap");wrap.append(commercialNode("span","commercial-field-label",label));
   const input=commercialNode(type==="textarea"?"textarea":"input","commercial-field");input.value=value||"";
   if(type!=="textarea")input.type=type;else input.rows=3;
   Object.assign(input,attrs);createFields[key]=input;wrap.append(input);createAreaForm.append(wrap);
  };
  addAreaField("System code","systemCode","text","",{required:true,maxLength:30,pattern:"[A-Z0-9_-]{2,30}",placeholder:"READING"});
  addAreaField("Stable access key","accessKey","text","",{required:true,maxLength:100,pattern:"southstabr\\.area\\.[a-z0-9_]+\\.access",placeholder:"southstabr.area.reading.access"});
  addAreaField("Display name","displayName","text","",{required:true,minLength:2,maxLength:100,placeholder:"Reading"});
  addAreaField("Description","description","text","",{maxLength:2000,placeholder:"What this area provides"});
  addAreaField("Area metadata JSON","metadata","textarea",'{"category":"learning","supports":[]}',{spellcheck:false});
  addAreaField("Default entitlement template JSON","entitlementTemplate","textarea",'{"capabilities":["read","write"],"limits":{},"features":{}}',{spellcheck:false});
  const createAreaButton=commercialNode("button","commercial-button","Register area");createAreaButton.type="submit";createAreaForm.append(createAreaButton);
  createAreaForm.addEventListener("submit",async event=>{
   event.preventDefault();createAreaButton.disabled=true;
   try{
    const metadata=JSON.parse(createFields.metadata.value),entitlementTemplate=JSON.parse(createFields.entitlementTemplate.value);
    await commercialPost("/commercial/areas/save",{
     systemCode:createFields.systemCode.value.trim().toUpperCase(),
     accessKey:createFields.accessKey.value.trim(),
     displayName:createFields.displayName.value.trim(),
     description:createFields.description.value.trim(),
     metadata,entitlementTemplate,operationalState:"available",
     accessPolicy:{allow_new_sessions:true,allow_reads:true,allow_writes:true}
    });
    status.textContent="Area registered across all account shards and central DIRECTORY.";await loadCommercial();
   }catch(error){status.textContent=error.message||"Area registration failed.";createAreaButton.disabled=false;}
  });
  admin.append(createAreaForm);

  for(const area of data.areaCatalog||[]){
   const system=(data.systemCatalog||[]).find(item=>item.access_key===area.access_key)||{};
   const card=commercialNode("article","commercial-area-admin-card");
   const heading=commercialNode("div","commercial-area-admin-heading");
   heading.append(commercialNode("strong","",area.display_name),commercialNode("span","commercial-state",area.operational_state.toUpperCase()));
   card.append(heading,commercialNode("code","commercial-detail",area.access_key));
   const nameInput=commercialNode("input","commercial-field");nameInput.value=area.display_name;nameInput.maxLength=100;
   const descInput=commercialNode("textarea","commercial-field");descInput.rows=2;descInput.value=area.description||"";
   const metadataInput=commercialNode("textarea","commercial-field");metadataInput.rows=4;metadataInput.spellcheck=false;metadataInput.value=JSON.stringify(area.metadata||{},null,2);
   const templateInput=commercialNode("textarea","commercial-field");templateInput.rows=4;templateInput.spellcheck=false;templateInput.value=JSON.stringify(system.entitlement_template||{capabilities:["read","write"],limits:{},features:{}},null,2);
   const stateSelect=commercialNode("select","commercial-field");
   for(const value of ["available","degraded","maintenance","offline","capacity_limited"]){const option=commercialNode("option","",value.replaceAll("_"," "));option.value=value;stateSelect.append(option);}
   stateSelect.value=area.operational_state;
   const stateMessage=commercialNode("input","commercial-field");stateMessage.value=area.status_message||"";stateMessage.maxLength=500;stateMessage.placeholder="Temporary service message";
   const retryInput=commercialNode("input","commercial-field");retryInput.type="datetime-local";
   retryInput.value=area.retry_after?new Date(area.retry_after).toISOString().slice(0,16):"";
   const accessPolicy=area.access_policy||{};
   const checks={};
   const policyField=commercialNode("fieldset","commercial-area-policy");
   policyField.append(commercialNode("legend","","Operational policy"));
   for(const [key,label] of [["allow_new_sessions","Allow new sessions"],["allow_reads","Allow reads"],["allow_writes","Allow writes"]]){
    const line=commercialNode("label","commercial-system-option"),input=commercialNode("input","");input.type="checkbox";input.checked=accessPolicy[key]===true;checks[key]=input;line.append(input,commercialNode("span","",label));policyField.append(line);
   }
   const fields=[[ "Display name",nameInput ],["Description",descInput],["Area metadata JSON",metadataInput],["Default entitlement JSON",templateInput],["Operational status",stateSelect],["Status message",stateMessage],["Retry after",retryInput]];
   for(const [label,input] of fields){const wrap=commercialNode("label","commercial-field-wrap");wrap.append(commercialNode("span","commercial-field-label",label),input);card.append(wrap);}
   card.append(policyField);
   const saveArea=commercialNode("button","commercial-button is-secondary","Save area settings");saveArea.type="button";
   saveArea.addEventListener("click",async()=>{
    saveArea.disabled=true;
    try{
     const metadata=JSON.parse(metadataInput.value),entitlementTemplate=JSON.parse(templateInput.value);
     await commercialPost("/commercial/areas/save",{
      systemCode:area.system_code,accessKey:area.access_key,displayName:nameInput.value.trim(),
      description:descInput.value.trim(),metadata,entitlementTemplate,operationalState:stateSelect.value,
      statusMessage:stateMessage.value.trim(),reasonCode:"admin_configuration",
      retryAfter:retryInput.value?new Date(retryInput.value).toISOString():null,
      accessPolicy:Object.fromEntries(Object.entries(checks).map(([key,input])=>[key,input.checked]))
     });
     status.textContent="Area settings and structured defaults were saved.";await loadCommercial();
    }catch(error){status.textContent=error.message||"Area settings could not be saved.";saveArea.disabled=false;}
   });
   const statusOnly=commercialNode("button","commercial-button is-secondary","Apply status only");statusOnly.type="button";
   statusOnly.addEventListener("click",async()=>{
    statusOnly.disabled=true;
    try{
     await commercialPost("/commercial/areas/operations",{
      scope:"area",accessKey:area.access_key,operationalState:stateSelect.value,
      statusMessage:stateMessage.value.trim(),reasonCode:stateSelect.value==="capacity_limited"?"capacity_defence":"area_admin_override",
      retryAfter:retryInput.value?new Date(retryInput.value).toISOString():null,
      accessPolicy:Object.fromEntries(Object.entries(checks).map(([key,input])=>[key,input.checked]))
     });
     status.textContent="Area operational state was applied globally.";await loadCommercial();
    }catch(error){status.textContent=error.message||"Area status could not be updated.";statusOnly.disabled=false;}
   });
   card.append(saveArea,statusOnly);admin.append(card);
  }

  const adminQueue=data.adminQueue||{signals:[],penaltyReviews:[],policies:[]};
  admin.append(commercialNode("h4","","Account-sharing evidence across account shards"));
  if(!adminQueue.signals.length)admin.append(commercialNode("p","commercial-empty","No pending account-sharing signals require review."));
  for(const signal of adminQueue.signals){
   const handoff=signal.event_type==="account_handoff_suspected";
   const concurrent=signal.event_type==="concurrent_use_detected";
   const deviceCount=Number(signal.deviceCount||0),browserCount=Number(signal.browserCount||0);
   const transitions=Number(signal.context?.transitionCount||0);
   const evidenceReady=handoff
    ?signal.context?.sequentialPattern===true&&transitions>=4&&deviceCount>=5&&browserCount>=3
    :concurrent
      ?Number(signal.signalCount)>=3&&deviceCount>=2&&browserCount>=1&&
        Boolean(signal.context?.activeSessionId&&signal.context?.requestingSessionId&&
          signal.context.activeSessionId!==signal.context.requestingSessionId)
      :signal.context?.deviceEvidence?.distinctDevices===true;
   const row=commercialNode("article","commercial-record");row.append(
    commercialNode("strong","",handoff?"Sequential session hand-off signal · Shard "+signal.shardId:
      concurrent?"Sustained concurrent-device signal · Shard "+signal.shardId:
      "Concurrent server-write signal · Shard "+signal.shardId),
    commercialNode("span","commercial-detail",(signal.account_username||"Account")+" · "+(signal.context?.operationType||"session activity")+" · "+signal.signalCount+" repeated attempts · "+fmtTime(signal.last_seen_at)),
    commercialNode("span","commercial-detail",deviceCount+" distinct device identifiers · "+browserCount+" browser fingerprints"+
      (handoff?" · "+transitions+" session hand-offs":concurrent?" · "+Number(signal.signalCount||0)+" overlapping observation samples":""))
   );
   row.append(commercialNode("p","commercial-detail","These are corroborating security signals, not proof of separate people. Do not confirm a case unless the protected evidence and its context support the finding."));
   const reason=commercialNode("input","commercial-reason");reason.type="text";reason.maxLength=1000;reason.required=true;reason.placeholder="Review notes (at least 8 characters)";
   const actions=commercialNode("div","commercial-actions");
   for(const decision of ["confirmed","dismissed"]){
    const button=commercialNode("button","commercial-button is-secondary",decision==="confirmed"?"Confirm occurrence":"Dismiss signal");
    button.type="button";button.disabled=decision==="confirmed"&&!evidenceReady;
    if(button.disabled)button.title="Distinct-device corroboration is incomplete.";
    button.addEventListener("click",async()=>{if(reason.value.trim().length<8){status.textContent="Add a review note of at least eight characters.";reason.focus();return;}button.disabled=true;try{await commercialPost("/commercial/occurrences/review",{eventId:signal.id,decision,reason:reason.value.trim(),shardId:signal.shardId});await loadCommercial();}catch(error){status.textContent=error.message||"The review could not be saved.";button.disabled=decision==="confirmed"&&!evidenceReady; }});
    actions.append(button);
   }
   row.append(reason,actions);admin.append(row);
  }
  admin.append(commercialNode("h4","","Customer contest status"));
  if(!(adminQueue.contestReviews||[]).length)admin.append(commercialNode("p","commercial-empty","No customer contests are waiting for review."));
  for(const contest of adminQueue.contestReviews||[]){
   const stage=contest.review_stage==="awaiting_obsidian"?"Sent to Obsidian · independent judgment pending":"Released to the administrator review queue";
   const row=commercialNode("article","commercial-record");
   row.append(commercialNode("strong","","Contest · occurrence #"+contest.occurrence_number+" · Shard "+contest.shardId),
    commercialNode("span","commercial-detail",(contest.account_username||"Account")+" · "+fmtTime(contest.submitted_at)),
    commercialNode("span","commercial-detail",stage+" · occurrence ID "+contest.occurrence_id+" · source event "+(contest.source_session_event_id||"unavailable")),
    commercialNode("p","commercial-detail",contest.reason||"No customer statement."));
   admin.append(row);
  }
  const openControl=commercialNode("a","commercial-link","Open Southstabr Control to prepare a reasoned opinion");
  openControl.href="/admin/";openControl.rel="noopener noreferrer";admin.append(openControl);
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

let profileAreaStatusVerified=false;
function renderSystems(profile){
 const allowed=new Set((profile.systems||[]).map(system=>system.code));
 const areaStates=new Map((profile.areaStatuses||[]).map(system=>[system.code,system]));
 profileAreaStatusVerified=profile.areaAvailabilityVerified===true;
 configureSystem("#dictionary-card","#dictionary-status","DICTIONARY","/dictionary/",allowed,areaStates);
 configureSystem("#finance-card","#finance-card-status","FINANCE","/moneta/",allowed,areaStates);
}
let membershipCheckRunning=false;
async function recheckMembership(){
 if(membershipCheckRunning||document.visibilityState==="hidden"||window.SouthstabrAvailabilityGate?.isActive?.())return;
 membershipCheckRunning=true;
 try{
  const profile=await api("/auth/me");
  renderRenewalNotice(profile);
  if(!["active","payment_pending"].includes(profile.access?.status)&&profile.user?.accountType!=="family_guest"){
   window.location.replace("/renewal/");
  }
 }catch(error){
  if(error.status===401){
   window.location.replace("/account/");
  }else{
   const state=document.querySelector("#account-state");
   if(state)state.textContent="CORE CONNECTION INTERRUPTED · RETRYING";
   if(!window.SouthstabrAvailabilityGate?.isActive?.())window.setTimeout(()=>void recheckMembership(),5000);
  }
 }finally{
  membershipCheckRunning=false;
 }
}
const familyCopy={
 "en-CA":{
  eyebrow:"FAMILY / MEMBERS & ACCESS",title:"Family management",ownerActive:"FAMILY PLAN ACTIVE",ownerInactive:"FAMILY ACCESS INACTIVE",
  ownerNoteActive:"Manage one-time invitations, member access and family relationships. The subscription stays with the primary account.",
  ownerNoteInactive:"Existing family records remain visible, but new invitations require an active Family plan.",
  guestPlaces:"Guest places: {members} members + {invites} pending invitations / {total} guest places. The paying owner is not counted.",
  invitations:"Invitations",createInvitation:"Create one-time invitation",creating:"Creating…",createAnother:"Create another one-time invitation",
  invitationCreated:"One-time invitation created",copyInvitation:"Copy invitation",copied:"Copied",copyUnavailable:"Copy unavailable",
  activeFamilyRequired:"An active Family plan is required.",allReserved:"All guest places are occupied or reserved.",
  pendingInvitation:"Pending invitation",expires:"Expires {date}",revoke:"Revoke",revokeError:"Could not revoke invitation",
  members:"Members",noMembers:"No invited members yet.",memberMeta:"{username} · joined {date}",
  enableAccess:"Enable product access",disableAccess:"Disable product access",permissionError:"Permission update failed",
  remove:"Remove",confirmRemove:"Confirm removal",removing:"Removing…",cancel:"Cancel",removeError:"Member removal failed",
  guestActive:"FAMILY ACCESS ACTIVE",guestSuspended:"FAMILY ACCESS SUSPENDED",
  guestNote:"You use your own identity and credentials. A family relationship does not expose either person's private workspace to the other.",
  plan:"Plan: {plan}",productAccess:"Product access: {state}",enabled:"enabled",disabled:"disabled",areaAccessTitle:"Area access",areaEnabled:"Enabled",areaDisabled:"Disabled",areaKey:"Access key",areaPermissionError:"Area access could not be updated.",
  leaveFamily:"Leave family and keep my account",
  leaveConfirm:"This ends the family relationship and changes this same identity into an individual account. Your own records and history remain attached to your identity. The family subscription is not transferred and no payment is created.",
  confirmConvert:"Confirm and convert",converting:"Converting…",accountConverted:"ACCOUNT CONVERTED",
  conversionNote:"Your individual identity and eligible data have been preserved. The family subscription was not transferred.",
  convertedWithPlan:"Your account is now individual. Your own active plan remains available.",
  convertedNoPlan:"Your account is now individual. Choose an individual plan to restore product access.",
  familyUnavailable:"FAMILY DATA UNAVAILABLE",loadFailure:"No family change was made. Reload the Dashboard after the Core connection returns."
 },
 "pt-BR":{
  eyebrow:"FAMÍLIA / MEMBROS E ACESSO",title:"Gerenciamento familiar",ownerActive:"PLANO FAMILIAR ATIVO",ownerInactive:"ACESSO FAMILIAR INATIVO",
  ownerNoteActive:"Gerencie convites de uso único, acesso dos membros e vínculos familiares. A assinatura permanece na conta principal.",
  ownerNoteInactive:"Os vínculos familiares existentes continuam visíveis, mas novos convites exigem um plano Familiar ativo.",
  guestPlaces:"Vagas para convidados: {members} membros + {invites} convites pendentes / {total} vagas. A pessoa titular pagante não entra nessa contagem.",
  invitations:"Convites",createInvitation:"Criar convite de uso único",creating:"Criando…",createAnother:"Criar outro convite de uso único",
  invitationCreated:"Convite de uso único criado",copyInvitation:"Copiar convite",copied:"Copiado",copyUnavailable:"Cópia indisponível",
  activeFamilyRequired:"É necessário ter um plano Familiar ativo.",allReserved:"Todas as vagas para convidados estão ocupadas ou reservadas.",
  pendingInvitation:"Convite pendente",expires:"Expira em {date}",revoke:"Revogar",revokeError:"Não foi possível revogar o convite",
  members:"Membros",noMembers:"Ainda não há convidados.",memberMeta:"{username} · entrou em {date}",
  enableAccess:"Ativar acesso aos produtos",disableAccess:"Desativar acesso aos produtos",permissionError:"Não foi possível atualizar a permissão",
  remove:"Remover",confirmRemove:"Confirmar remoção",removing:"Removendo…",cancel:"Cancelar",removeError:"Não foi possível remover o membro",
  guestActive:"ACESSO FAMILIAR ATIVO",guestSuspended:"ACESSO FAMILIAR SUSPENSO",
  guestNote:"Você utiliza sua própria identidade e suas próprias credenciais. O vínculo familiar não permite que uma pessoa acesse o espaço privado da outra.",
  plan:"Plano: {plan}",productAccess:"Acesso aos produtos: {state}",enabled:"ativado",disabled:"desativado",areaAccessTitle:"Acesso por área",areaEnabled:"Ativado",areaDisabled:"Desativado",areaKey:"Chave de acesso",areaPermissionError:"Não foi possível atualizar o acesso à área.",
  leaveFamily:"Sair da família e manter minha conta",
  leaveConfirm:"Isso encerra o vínculo familiar e transforma esta mesma identidade em uma conta individual. Seus próprios registros e histórico continuam associados à sua identidade. A assinatura familiar não será transferida e nenhuma cobrança será criada.",
  confirmConvert:"Confirmar e converter",converting:"Convertendo…",accountConverted:"CONTA CONVERTIDA",
  conversionNote:"Sua identidade individual e os dados elegíveis foram preservados. A assinatura familiar não foi transferida.",
  convertedWithPlan:"Sua conta agora é individual. Seu plano individual ativo continua disponível.",
  convertedNoPlan:"Sua conta agora é individual. Escolha um plano individual para recuperar o acesso aos produtos.",
  familyUnavailable:"DADOS FAMILIARES INDISPONÍVEIS",loadFailure:"Nenhuma alteração familiar foi feita. Recarregue o Dashboard quando a conexão com o Core voltar."
 },
 "es-AR":{
  eyebrow:"FAMILIA / MIEMBROS Y ACCESO",title:"Administración familiar",ownerActive:"PLAN FAMILIAR ACTIVO",ownerInactive:"ACCESO FAMILIAR INACTIVO",
  ownerNoteActive:"Administrá las invitaciones de un solo uso, el acceso de los miembros y los vínculos familiares. La suscripción permanece en la cuenta principal.",
  ownerNoteInactive:"Los vínculos familiares existentes siguen visibles, pero las nuevas invitaciones requieren un plan Familiar activo.",
  guestPlaces:"Cupos para invitados: {members} miembros + {invites} invitaciones pendientes / {total} cupos. La persona titular que paga no se cuenta.",
  invitations:"Invitaciones",createInvitation:"Crear invitación de un solo uso",creating:"Creando…",createAnother:"Crear otra invitación de un solo uso",
  invitationCreated:"Invitación de un solo uso creada",copyInvitation:"Copiar invitación",copied:"Copiado",copyUnavailable:"No se pudo copiar",
  activeFamilyRequired:"Se necesita un plan Familiar activo.",allReserved:"Todos los cupos para invitados están ocupados o reservados.",
  pendingInvitation:"Invitación pendiente",expires:"Vence el {date}",revoke:"Revocar",revokeError:"No se pudo revocar la invitación",
  members:"Miembros",noMembers:"Todavía no hay invitados.",memberMeta:"{username} · se unió el {date}",
  enableAccess:"Activar acceso a los productos",disableAccess:"Desactivar acceso a los productos",permissionError:"No se pudo actualizar el permiso",
  remove:"Quitar",confirmRemove:"Confirmar eliminación",removing:"Quitando…",cancel:"Cancelar",removeError:"No se pudo quitar al miembro",
  guestActive:"ACCESO FAMILIAR ACTIVO",guestSuspended:"ACCESO FAMILIAR SUSPENDIDO",
  guestNote:"Usás tu propia identidad y tus propias credenciales. El vínculo familiar no permite que una persona acceda al espacio privado de la otra.",
  plan:"Plan: {plan}",productAccess:"Acceso a los productos: {state}",enabled:"activado",disabled:"desactivado",areaAccessTitle:"Acceso por área",areaEnabled:"Activado",areaDisabled:"Desactivado",areaKey:"Clave de acceso",areaPermissionError:"No se pudo actualizar el acceso al área.",
  leaveFamily:"Salir de la familia y conservar mi cuenta",
  leaveConfirm:"Esto termina el vínculo familiar y convierte esta misma identidad en una cuenta individual. Tus propios registros e historial siguen asociados a tu identidad. La suscripción familiar no se transfiere y no se genera ningún cobro.",
  confirmConvert:"Confirmar y convertir",converting:"Convirtiendo…",accountConverted:"CUENTA CONVERTIDA",
  conversionNote:"Se conservaron tu identidad individual y los datos que te pertenecen. La suscripción familiar no se transfirió.",
  convertedWithPlan:"Tu cuenta ahora es individual. Tu propio plan activo sigue disponible.",
  convertedNoPlan:"Tu cuenta ahora es individual. Elegí un plan individual para recuperar el acceso a los productos.",
  familyUnavailable:"DATOS FAMILIARES NO DISPONIBLES",loadFailure:"No se realizó ningún cambio familiar. Recargá el Dashboard cuando vuelva la conexión con Core."
 }
};
function familyText(key,values={}){
 const language=String(document.documentElement.lang||"en-CA").toLowerCase();
 const locale=language.startsWith("pt")?"pt-BR":language.startsWith("es")?"es-AR":"en-CA";
 let value=familyCopy[locale][key]||familyCopy["en-CA"][key]||key;
 for(const [name,replacement] of Object.entries(values))value=value.replaceAll("{"+name+"}",String(replacement));
 return value;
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
  const title=panel.querySelector("#family-management-title");
  const eyebrow=panel.querySelector(".section-index");
  if(title)title.textContent=familyText("title");
  if(eyebrow)eyebrow.textContent=familyText("eyebrow");
  panel.hidden=false;content.replaceChildren();
  if(family.role==="owner"){
   const members=Array.isArray(family.guests)?family.guests:[];
   const invites=Array.isArray(family.invitations)?family.invitations:[];
   const total=Number(family.guestSeats||0);
   let available=Number(family.availableSeats||0);
   state.textContent=family.enabled?familyText("ownerActive"):familyText("ownerInactive");
   note.textContent=family.enabled?familyText("ownerNoteActive"):familyText("ownerNoteInactive");
   const stats=familyElement("div","family-stat-line",familyText("guestPlaces",{members:members.length,invites:invites.length,total}));
   content.append(stats,familyElement("h3","",familyText("invitations")));
   const create=familyButton(familyText("createInvitation"),async()=>{
    create.disabled=true;create.textContent=familyText("creating");
    try{
     const result=await api("/account/family/invitations",{method:"POST",body:JSON.stringify({})});
     const output=familyElement("div","family-invite-created");
     output.append(familyElement("strong","",familyText("invitationCreated")));
     const link=familyElement("a","",result.invitationUrl);link.href=result.invitationUrl;link.target="_blank";link.rel="noopener noreferrer";
     const copy=familyButton(familyText("copyInvitation"),async()=>{
      try{await navigator.clipboard.writeText(result.invitationUrl);copy.textContent=familyText("copied");copy.disabled=true;}
      catch{copy.textContent=familyText("copyUnavailable");copy.disabled=true;}
     });
     output.append(link,copy);content.prepend(output);
     available=Math.max(0,available-1);
     stats.textContent=familyText("guestPlaces",{members:members.length,invites:invites.length+(Number(family.availableSeats||0)-available),total});
     create.disabled=available===0;
     create.textContent=available===0?familyText("allReserved"):familyText("createAnother");
     state.textContent=familyText("invitationCreated");
    }catch(error){state.textContent=error.message||familyText("revokeError");create.disabled=false;create.textContent=familyText("createInvitation");}
   },!family.enabled||available<=0);
   content.append(create);
   if(!family.enabled)content.append(familyElement("p","family-muted",familyText("activeFamilyRequired")));
   else if(available<=0)content.append(familyElement("p","family-muted",familyText("allReserved")));
   for(const invite of invites){
    const row=familyElement("div","family-member-row"),detail=familyElement("div","family-member-detail");
    detail.append(familyElement("strong","",familyText("pendingInvitation")),familyElement("small","",familyText("expires",{date:fmtDate(invite.expires_at)})));
    const revoke=familyButton(familyText("revoke"),async()=>{
     revoke.disabled=true;revoke.textContent=familyText("creating");
     try{await api("/account/family/invitations/revoke",{method:"POST",body:JSON.stringify({invitationId:invite.id})});void loadFamilyManagement();}
     catch(error){state.textContent=error.message||familyText("revokeError");revoke.disabled=false;revoke.textContent=familyText("revoke");}
    });
    row.append(detail,revoke);content.append(row);
   }
   content.append(familyElement("h3","",familyText("members")));
   if(!members.length)content.append(familyElement("p","family-muted",familyText("noMembers")));
   for(const member of members){
    const row=familyElement("div","family-member-row"),detail=familyElement("div","family-member-detail");
    detail.append(familyElement("strong","",member.display_name||member.username||"Family guest"));
    detail.append(familyElement("small","",familyText("memberMeta",{username:member.username||"",date:member.joined_at?fmtDate(member.joined_at):"date unavailable"})));
    const actions=familyElement("div","family-member-actions");
    const hasAccess=Array.isArray(member.permissions)&&member.permissions.includes("product_access");
    actions.append(familyButton(hasAccess?familyText("disableAccess"):familyText("enableAccess"),async()=>{
     const button=actions.querySelector("button");if(button)button.disabled=true;
     try{await api("/account/family/members/permissions",{method:"POST",body:JSON.stringify({membershipId:member.id,productAccess:!hasAccess})});void loadFamilyManagement();}
     catch(error){state.textContent=error.message||familyText("permissionError");void loadFamilyManagement();}
    }));
    if(hasAccess){
     for(const area of family.availableAreas||[]){
      const saved=member.areaPermissions?.[area.access_key];
      const decision=saved?.decision||"inherit";
      const enabled=decision!=="deny";
      const areaRow=familyElement("div","family-area-permission-row");
      const areaDetail=familyElement("div","family-member-detail");
      areaDetail.append(
       familyElement("strong","",area.name),
       familyElement("small","",familyText("areaKey")+": "+area.access_key)
      );
      const toggle=familyButton(enabled?familyText("areaEnabled"):familyText("areaDisabled"),async()=>{
       toggle.disabled=true;
       try{
        await api("/account/family/members/permissions",{method:"POST",body:JSON.stringify({
         membershipId:member.id,
         areaPermissions:[{accessKey:area.access_key,decision:enabled?"deny":"allow"}]
        })});
        void loadFamilyManagement();
       }catch(error){state.textContent=error.message||familyText("areaPermissionError");toggle.disabled=false;}
      },false,enabled?"":"family-danger");
      areaRow.append(areaDetail,toggle);content.append(areaRow);
     }
    }
    actions.append(familyButton(familyText("remove"),()=>{
     actions.replaceChildren();
     actions.append(familyButton(familyText("confirmRemove"),async()=>{
      const button=actions.querySelector("button");if(button){button.disabled=true;button.textContent=familyText("removing");}
      try{await api("/account/family/remove",{method:"POST",body:JSON.stringify({membershipId:member.id})});void loadFamilyManagement();}
      catch(error){state.textContent=error.message||familyText("removeError");void loadFamilyManagement();}
     },false,"family-danger"));
     actions.append(familyButton(familyText("cancel"),()=>void loadFamilyManagement()));
    },false,"family-danger"));
    row.append(detail,actions);content.append(row);
   }
   renderFamilyHistory(content,family.history);
  }else{
   const permissions=Array.isArray(family.permissions)?family.permissions:[];
   state.textContent=family.access==="active"?familyText("guestActive"):familyText("guestSuspended");
   note.textContent=familyText("guestNote");
   const details=familyElement("div","family-guest-summary");
   details.append(familyElement("strong","",family.owner?.username||"Family owner"));
   details.append(familyElement("span","",familyText("plan",{plan:family.plan?.name||"not active"})));
   details.append(familyElement("span","",familyText("productAccess",{state:permissions.includes("product_access")?familyText("enabled"):familyText("disabled")})));
   content.append(details);
   if(Array.isArray(family.areaPermissions)&&family.areaPermissions.length){
    const areaSection=familyElement("section","family-guest-areas");
    areaSection.append(familyElement("h3","",familyText("areaAccessTitle")));
    for(const area of family.areaPermissions){
     const row=familyElement("div","family-history-row");
     row.append(familyElement("strong","",area.name));
     row.append(familyElement("span","",area.enabled?familyText("areaEnabled"):familyText("areaDisabled")));
     areaSection.append(row);
    }
    content.append(areaSection);
   }
   let confirming=false;
   content.append(familyButton(familyText("leaveFamily"),()=>{
    if(confirming)return;confirming=true;
    const confirmation=familyElement("div","family-confirmation");
    confirmation.append(familyElement("p","",familyText("leaveConfirm")));
    confirmation.append(familyButton(familyText("confirmConvert"),async()=>{
     const button=confirmation.querySelector("button");if(button){button.disabled=true;button.textContent=familyText("converting");}
     try{
      const result=await api("/account/family/convert",{method:"POST",body:JSON.stringify({confirm:true})});
      state.textContent=familyText("accountConverted");
      note.textContent=familyText("conversionNote");
      content.replaceChildren(familyElement("p","family-success",result.individualPlanAvailable?familyText("convertedWithPlan"):familyText("convertedNoPlan")));
      if(!result.individualPlanAvailable)window.setTimeout(()=>window.location.replace("/renewal/"),1200);
     }catch(error){state.textContent=error.message||familyText("familyUnavailable");confirming=false;void loadFamilyManagement();}
    },false,"family-danger"));
    confirmation.append(familyButton(familyText("cancel"),()=>{confirming=false;void loadFamilyManagement();}));
    content.append(confirmation);
   },false,"family-danger"));
   renderFamilyHistory(content,family.history);
  }
 }catch(error){
  panel.hidden=false;
  const title=panel.querySelector("#family-management-title"),eyebrow=panel.querySelector(".section-index");
  if(title)title.textContent=familyText("title");
  if(eyebrow)eyebrow.textContent=familyText("eyebrow");
  state.textContent=familyText("familyUnavailable");
  note.textContent=error.message||familyText("loadFailure");
  content.replaceChildren(familyElement("p","family-muted",familyText("loadFailure")));
 }
}


const friendCopy={
 "en-CA":{title:"Friends & favourites",subtitle:"Friendships are separate from Family guest access.",featureNotIncluded:"Friend requests and favourites are included with Plus and Premium individual plans.",profileId:"Your public profile ID",displayName:"Public display name",save:"Save profile",username:"Username or public profile ID",send:"Send friend request",limit:"Friends: {count} / {limit}",friends:"Your friends",incoming:"Incoming requests",outgoing:"Sent requests",none:"No friends yet.",noneIncoming:"No incoming requests.",noneOutgoing:"No pending sent requests.",accept:"Accept",decline:"Decline",cancel:"Cancel request",remove:"Remove friend",favourite:"Add to favourites",unfavourite:"Remove from favourites",copy:"Copy ID",copied:"Copied",saved:"Profile updated.",sent:"Friend request sent.",error:"Friend information could not be loaded.",sendError:"The friend request could not be sent.",displayError:"The profile could not be updated.",limitReached:"One or both accounts have reached the ten-friend limit."},
 "pt-BR":{title:"Amigos e favoritos",subtitle:"As amizades são independentes dos convidados da Família.",featureNotIncluded:"Pedidos de amizade e favoritos estão incluídos nos planos individuais Plus e Premium.",profileId:"Seu identificador público",displayName:"Nome público",save:"Salvar perfil",username:"Nome de usuário ou identificador público",send:"Enviar solicitação de amizade",limit:"Amigos: {count} / {limit}",friends:"Seus amigos",incoming:"Solicitações recebidas",outgoing:"Solicitações enviadas",none:"Você ainda não tem amigos.",noneIncoming:"Nenhuma solicitação recebida.",noneOutgoing:"Nenhuma solicitação enviada pendente.",accept:"Aceitar",decline:"Recusar",cancel:"Cancelar solicitação",remove:"Remover amigo",favourite:"Adicionar aos favoritos",unfavourite:"Remover dos favoritos",copy:"Copiar ID",copied:"Copiado",saved:"Perfil atualizado.",sent:"Solicitação de amizade enviada.",error:"Não foi possível carregar as informações de amizade.",sendError:"Não foi possível enviar a solicitação.",displayError:"Não foi possível atualizar o perfil.",limitReached:"Uma das contas já atingiu o limite de dez amigos."},
 "es-AR":{title:"Amigos y favoritos",subtitle:"Las amistades son independientes de los invitados de Familia.",featureNotIncluded:"Las solicitudes de amistad y los favoritos están incluidos en los planes individuales Plus y Premium.",profileId:"Tu identificador público",displayName:"Nombre público",save:"Guardar perfil",username:"Usuario o identificador público",send:"Enviar solicitud de amistad",limit:"Amigos: {count} / {limit}",friends:"Tus amigos",incoming:"Solicitudes recibidas",outgoing:"Solicitudes enviadas",none:"Todavía no tienes amigos.",noneIncoming:"No hay solicitudes recibidas.",noneOutgoing:"No hay solicitudes enviadas pendientes.",accept:"Aceptar",decline:"Rechazar",cancel:"Cancelar solicitud",remove:"Eliminar amigo",favourite:"Añadir a favoritos",unfavourite:"Quitar de favoritos",copy:"Copiar ID",copied:"Copiado",saved:"Perfil actualizado.",sent:"Solicitud de amistad enviada.",error:"No se pudo cargar la información de amistad.",sendError:"No se pudo enviar la solicitud.",displayError:"No se pudo actualizar el perfil.",limitReached:"Una de las cuentas ya alcanzó el límite de diez amigos."}
};
function friendText(key,values={}){
 const language=String(document.documentElement.lang||"en-CA").toLowerCase();
 const locale=language.startsWith("pt")?"pt-BR":language.startsWith("es")?"es-AR":"en-CA";
 let value=friendCopy[locale][key]||friendCopy["en-CA"][key]||key;
 for(const [name,replacement] of Object.entries(values))value=value.replaceAll("{"+name+"}",String(replacement));
 return value;
}
async function loadFriendManagement(){
 const panel=document.querySelector("#friend-management"),state=document.querySelector("#friend-management-state"),content=document.querySelector("#friend-management-content");
 if(!panel||!state||!content)return;
 panel.hidden=false;state.textContent="…";content.replaceChildren();
 try{
  const data=await api("/account/friends");
  state.textContent=friendText("limit",{count:data.friendCount,limit:data.friendLimit});
  const identity=familyElement("div","friend-profile-identity");
  const idLabel=familyElement("span","friend-section-label",friendText("profileId"));
  const idValue=familyElement("code","friend-profile-id",data.profile?.id||"Unavailable");
  const copy=familyButton(friendText("copy"),async()=>{
   try{await navigator.clipboard.writeText(data.profile.id);copy.textContent=friendText("copied");}
   catch{copy.textContent=data.profile.id||"Unavailable";}
  });
  identity.append(idLabel,idValue,copy);content.append(identity);
  const profileForm=familyElement("form","friend-profile-form");
  const nameLabel=familyElement("label","friend-input-label",friendText("displayName"));
  const nameInput=familyElement("input","friend-input");nameInput.maxLength=80;nameInput.value=data.profile?.displayName||"";nameLabel.append(nameInput);
  const saveName=familyButton(friendText("save"),async()=>{
   saveName.disabled=true;
   try{await api("/account/profile/display-name",{method:"POST",body:JSON.stringify({displayName:nameInput.value})});state.textContent=friendText("saved");}
   catch(error){state.textContent=error.message||friendText("displayError");}
   finally{saveName.disabled=false;}
  });
  profileForm.append(nameLabel,saveName);profileForm.addEventListener("submit",event=>event.preventDefault());content.append(profileForm);
  const requestForm=familyElement("form","friend-request-form");
  const targetInput=familyElement("input","friend-input");targetInput.required=true;targetInput.maxLength=100;targetInput.placeholder=friendText("username");
  const send=familyButton(friendText("send"),async()=>{
   if(!targetInput.value.trim())return;
   send.disabled=true;
   try{await api("/account/friends/requests",{method:"POST",body:JSON.stringify({profileId:targetInput.value.trim(),username:targetInput.value.trim()})});targetInput.value="";state.textContent=friendText("sent");await loadFriendManagement();}
   catch(error){state.textContent=error.message==="friend_limit_reached"?friendText("limitReached"):error.message||friendText("sendError");send.disabled=false;}
  });
  requestForm.append(targetInput,send);requestForm.addEventListener("submit",event=>event.preventDefault());content.append(requestForm);
  const section=(title,empty)=>{
   const node=familyElement("section","friend-list-section");node.append(familyElement("h3","",title));
   if(empty)node.append(familyElement("p","family-muted",empty));
   content.append(node);return node;
  };
  const friends=section(friendText("friends"),data.friends?.length?null:friendText("none"));
  for(const friend of data.friends||[]){
   const row=familyElement("article","friend-row"),details=familyElement("div","friend-row-details");
   details.append(familyElement("strong","",friend.displayName||friend.username),familyElement("span","", "@"+friend.username));
   row.append(details);
   row.append(familyButton(friend.isFavourite?"★": "☆",async()=>{
    try{await api("/account/friends/favourites",{method:"POST",body:JSON.stringify({friendUserId:friend.id,isFavourite:!friend.isFavourite})});await loadFriendManagement();}
    catch(error){state.textContent=error.message||friendText("error");}
   }));
   row.append(familyButton(friendText("remove"),async()=>{
    const answer=familyElement("div","friend-remove-confirm");
    answer.append(familyElement("span","","Remove "+friend.displayName+" from your friends?"));
    answer.append(familyButton(friendText("remove"),async()=>{try{await api("/account/friends/remove",{method:"POST",body:JSON.stringify({friendUserId:friend.id})});await loadFriendManagement();}catch(error){state.textContent=error.message||friendText("error");}},false,"family-danger"));
    answer.append(familyButton(familyText("cancel"),()=>answer.remove()));
    row.replaceChildren(details,answer);
   },false,"family-danger"));
   friends.append(row);
  }
  const incoming=section(friendText("incoming"),data.incoming?.length?null:friendText("noneIncoming"));
  for(const request of data.incoming||[]){
   const row=familyElement("article","friend-row"),profile=request.profile;
   row.append(familyElement("strong","",profile.displayName+" · @"+profile.username));
   row.append(familyButton(friendText("accept"),async()=>{try{await api("/account/friends/requests/accept",{method:"POST",body:JSON.stringify({requestId:request.id})});await loadFriendManagement();}catch(error){state.textContent=error.message==="friend_limit_reached"?friendText("limitReached"):error.message||friendText("error");}}));
   row.append(familyButton(friendText("decline"),async()=>{try{await api("/account/friends/requests/decline",{method:"POST",body:JSON.stringify({requestId:request.id})});await loadFriendManagement();}catch(error){state.textContent=error.message||friendText("error");}},false,"family-danger"));
   incoming.append(row);
  }
  const outgoing=section(friendText("outgoing"),data.outgoing?.length?null:friendText("noneOutgoing"));
  for(const request of data.outgoing||[]){
   const row=familyElement("article","friend-row");
   row.append(familyElement("strong","",request.profile.displayName+" · @"+request.profile.username));
   row.append(familyButton(friendText("cancel"),async()=>{try{await api("/account/friends/requests/cancel",{method:"POST",body:JSON.stringify({requestId:request.id})});await loadFriendManagement();}catch(error){state.textContent=error.message||friendText("error");}},false,"family-danger"));
   outgoing.append(row);
  }
 }catch(error){
  const message=error.code==="friend_feature_not_included"?friendText("featureNotIncluded"):friendText("error");
  state.textContent=message;
  content.replaceChildren(familyElement("p","family-muted",message));
 }
}

let dashboardInitialised=false;
async function initialiseDashboard(){
 const year=document.querySelector("#year");if(year)year.textContent=String(new Date().getFullYear());
  try{
  const profile=await api("/auth/me");
  renderRenewalNotice(profile);
  if(profile.access?.status!=="active"&&profile.user?.accountType!=="family_guest"){
   window.__southstabrNavigationPending=true;
   window.location.replace("/renewal/");
   return;
  }
  const username=profile.user?.username||"there";
  const headerUsername=document.querySelector("#header-username");if(headerUsername)headerUsername.textContent=username.toUpperCase();
  document.querySelector("#account-state").textContent="ACCOUNT CONNECTED";
  renderAccountContext(profile);
  void loadFamilyManagement();
  void loadFriendManagement();
  document.querySelector("#member-since").textContent=profile.user?.lastLoginAt?"LAST SIGN-IN "+fmtDate(profile.user.lastLoginAt).toUpperCase():"SOUTHSTAR MEMBER";
  renderMembership(profile.subscription);renderActivity(profile.recentActivity);renderSystems(profile);void renderStorageOverview(profile);void loadCommercial();
  await window.__southstabrReleasePreloader?.();
  window.setInterval(recheckMembership,60000);
  dashboardInitialised=true;
  window.addEventListener("focus",recheckMembership);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void recheckMembership();});
 }catch(error){
  if(error.status===401){
   window.__southstabrNavigationPending=true;
   window.location.replace("/account/");
   return;
  }
  const state=document.querySelector("#account-state");
  if(state)state.textContent="CORE CONNECTION INTERRUPTED · RETRYING";
  // Never reveal the dashboard before identity is verified. The shared gate
  // will resume this initial check after Obsidian confirms recovery.
  await window.__southstabrReleasePreloader?.();
  if(!window.SouthstabrAvailabilityGate?.isActive?.())window.setTimeout(()=>void initialiseDashboard(),5000);
 }
}
window.addEventListener("southstabr:availability-restored", () => {
 if(document.visibilityState!=="visible")return;
 if(!dashboardInitialised)void initialiseDashboard();
 else void recheckMembership();
});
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

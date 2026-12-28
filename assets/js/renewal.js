await window.SouthstarLanguage?.ready;
import { hubRequest as api } from "./shared/hub-api.js?v=auth-session-broadcast-v1";
const params=new URLSearchParams(window.location.search);
const status=document.querySelector("#service-status");
const statusText=document.querySelector("#service-status-text");
const planPicker=document.querySelector("#plan-picker");
const pendingPanel=document.querySelector("#pending-payment");
const paymentResult=document.querySelector("#payment-result");
const selectedPlanId={value:""};
let profile=null;
let plans=[];
const setStatus=(message,kind="")=>{
 statusText.textContent=message;
 status.classList.remove("is-online","is-error");
 if(kind)status.classList.add("is-"+kind);
};
const interfaceLocale=()=>window.SouthstarLanguage?.getLanguage()||document.documentElement.lang||"en-CA";
const money=value=>new Intl.NumberFormat(interfaceLocale(),{style:"currency",currency:"BRL"}).format(Number(value)/100);
const date=value=>{
 if(!value)return "Not recorded";
 const parsed=new Date(value);
 return Number.isNaN(parsed.getTime())?"Not recorded":new Intl.DateTimeFormat(interfaceLocale(),{dateStyle:"medium",timeZone:"America/Fortaleza"}).format(parsed);
};
function setMessage(title,description,kind=""){
 document.querySelector("#result-title").textContent=title;
 document.querySelector("#result-description").textContent=description;
 paymentResult.hidden=false;
 paymentResult.classList.toggle("is-success",kind==="success");
 document.querySelector("#result-symbol").textContent=kind==="success"?"✓":"◷";
}
function selectPlan(plan,button){
 selectedPlanId.value=plan.id;
 document.querySelectorAll(".plan-card").forEach(card=>card.setAttribute("aria-pressed","false"));
 button.setAttribute("aria-pressed","true");
 document.querySelector("#renew-button").disabled=false;
}
function renderPlans(){
 const grid=document.querySelector("#plan-grid");
 grid.replaceChildren();
 const active=plans.filter(plan=>plan.is_active&&plan.billing_interval==="monthly").sort((a,b)=>Number(a.price_cents)-Number(b.price_cents));
 if(!active.length)throw new Error("The HUB has no active monthly memberships configured.");
 for(const plan of active){
  const card=document.createElement("button");
  card.type="button";card.className="plan-card";card.setAttribute("aria-pressed","false");
  const top=document.createElement("span");top.className="plan-card-top";
  const name=document.createElement("strong");name.textContent=plan.name;
  const tier=document.createElement("small");tier.textContent=Number(plan.family_seats||0)>0?"FAMILY":(plan.tier_code==="professional"?"FULL ACCESS":plan.tier_code.toUpperCase());
  top.append(name,tier);
  const price=document.createElement("span");price.className="plan-card-price";price.textContent=money(plan.price_cents);
  const per=document.createElement("small");per.textContent=" / month";price.append(per);
  const copy=document.createElement("p");copy.className="plan-card-copy";copy.textContent=plan.description||"Monthly SOUTHSTAR membership.";
  const features=plan.features||{};
  const totalAreas=Number(features["areas.total_limit"]||0);
  const exclusiveAreas=Number(features["areas.family_exclusive_limit"]||0);
  const guestSeats=Number(plan.family_seats||0);
  const meta=document.createElement("small");meta.className="plan-card-meta";
  const metaParts=[];
  if(totalAreas>0)metaParts.push(totalAreas+" AREAS");
  if(exclusiveAreas>0)metaParts.push(exclusiveAreas+" FAMILY-EXCLUSIVE");
  if(guestSeats>0)metaParts.push(guestSeats+" GUEST"+(guestSeats===1?"":"S"));
  meta.textContent=metaParts.join(" · ");
  const bottom=document.createElement("span");bottom.className="plan-card-bottom";
  const cadence=document.createElement("span");cadence.textContent="ONE MONTH";
  const label=document.createElement("strong");label.textContent="CHOOSE";
  bottom.append(cadence,label);
  card.append(top,price,copy,meta,bottom);
  card.addEventListener("click",()=>selectPlan(plan,card));
  grid.append(card);
 }
 const preferred=active.find(plan=>plan.id===profile?.subscription?.plan_id)||active[0];
 const preferredButton=[...grid.querySelectorAll(".plan-card")][active.indexOf(preferred)];
 if(preferredButton)selectPlan(preferred,preferredButton);
}
function showPendingCheckout(){
 window.location.replace("/account/?payment=pending");
}
async function verifyRenewalPayment(){
 paymentResult.hidden=false;
 planPicker.hidden=true;pendingPanel.hidden=true;
 setStatus("Asking InfinitePay to verify your payment…");
 setMessage("Checking your payment","The HUB is checking the transaction directly with InfinitePay.");
 document.querySelector("#retry-verification").hidden=false;
 try{
  const result=await api("/payments/verify",{method:"POST",body:JSON.stringify({
   order_nsu:params.get("order_nsu")||"",
   transaction_nsu:params.get("transaction_nsu")||"",
   slug:params.get("slug")||"",
   receipt_url:params.get("receipt_url")||"",
   capture_method:params.get("capture_method")||""
  })});
  if(result.signedIn===false){
   setMessage("Payment confirmed","Your membership is active. This browser could not restore the previous session, so sign in to continue.","success");
   setStatus("Payment verified. Sign in to continue.","online");
   document.querySelector("#retry-verification").hidden=true;
   window.history.replaceState({},document.title,window.location.pathname);
   return;
  }
  const updated=await api("/auth/me");
  if(updated.access?.status==="active"){
   setMessage("Payment confirmed","Your SOUTHSTAR membership is active again. Returning to your personal space.","success");
   setStatus("Payment verified. Access restored.","online");
   document.querySelector("#retry-verification").hidden=true;
   window.history.replaceState({},document.title,window.location.pathname);
   window.setTimeout(()=>window.location.replace("/dashboard/"),900);
   return;
  }
  throw new Error("The payment was confirmed, but the membership period has not appeared yet. Check again in a moment.");
 }catch(error){
  if(error.status===403 && error.code==="checkout_session_mismatch"){
   setMessage("Payment confirmed",error.message+" Sign in with the correct account to continue.","success");
   setStatus("Payment verified. Account sign-in is required.","online");
   document.querySelector("#retry-verification").hidden=true;
  }else{
   setMessage("Payment not confirmed yet",error.message||"Your access will return once InfinitePay confirms this payment.");
   setStatus("Access remains paused until the payment is verified.","error");
   document.querySelector("#retry-verification").hidden=false;
  }
 }
}
async function renew(){
 const button=document.querySelector("#renew-button");
 if(!selectedPlanId.value)return;
 button.disabled=true;
 setStatus("Creating your secure renewal checkout…");
 try{
  const result=await api("/subscriptions/renew",{method:"POST",body:JSON.stringify({planId:selectedPlanId.value})});
  if(result.status!=="awaiting_payment")throw new Error("The payment service did not prepare a checkout session.");
  setStatus("Opening your payment window…","online");
  window.location.assign("/account/?payment=pending");
 }catch(error){
  setStatus(error.message,"error");
  button.disabled=false;
 }
}
document.querySelector("#renew-button").addEventListener("click",renew);
document.querySelector("#retry-verification").addEventListener("click",verifyRenewalPayment);
const signOutButton=document.querySelector("#signout-button");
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
  setStatus("Could not end your session. Check your connection and try again.","error");
  console.warn("Could not end the SOUTHSTAR session.",error.message);
 }
});
(async()=>{
 const year=new Date().getFullYear(); 
 document.querySelector("#service-status-text").textContent="Checking your membership…";
 document.querySelector("#year")?.replaceChildren(document.createTextNode(String(year)));
 try{
  profile=await api("/auth/me");
  if(profile.access?.status==="active"){window.location.replace("/dashboard/");return;}
  document.querySelector("#renewal-username").textContent=(profile.user?.username||"YOUR MEMBERSHIP").toUpperCase();
  document.querySelector("#previous-plan").textContent=profile.subscription?.plan_name||"No previous plan";
  document.querySelector("#previous-end").textContent=date(profile.subscription?.current_period_end);
  setStatus(profile.access?.status==="payment_pending"?"A renewal payment is awaiting completion.":"Your membership needs renewal.","error");
  if(params.get("payment")==="return"){await verifyRenewalPayment();return;}
  if(profile.pendingCheckout?.checkout_url){showPendingCheckout(profile.pendingCheckout);return;}
  const data=await api("/plans");
  plans=Array.isArray(data.plans)?data.plans:[];
  renderPlans();
 }catch(error){
  setStatus(error.message||"We could not verify your membership.","error");
  planPicker.hidden=true;
 }
})();

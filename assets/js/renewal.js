const API_BASE="https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const TOKEN_KEY="southstar_hub_session";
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
const api=async(path,options={})=>{
 const headers=new Headers(options.headers||{});
 if(options.body)headers.set("Content-Type","application/json");
 const token=sessionStorage.getItem(TOKEN_KEY);
 if(token)headers.set("Authorization","Bearer "+token);
 const response=await fetch(API_BASE+path,{...options,headers,mode:"cors",cache:"no-store",credentials:"omit"});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok){const error=new Error(data.message||"The request could not be completed.");error.status=response.status;error.code=data.error||"request_failed";throw error;}
 return data;
};
const money=value=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"BRL"}).format(Number(value)/100);
const date=value=>{
 if(!value)return "Not recorded";
 const parsed=new Date(value);
 return Number.isNaN(parsed.getTime())?"Not recorded":new Intl.DateTimeFormat("en-CA",{dateStyle:"medium",timeZone:"America/Fortaleza"}).format(parsed);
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
 if(active.length!==2)throw new Error("The HUB is not configured with its two monthly plans.");
 for(const plan of active){
  const card=document.createElement("button");
  card.type="button";card.className="plan-card";card.setAttribute("aria-pressed","false");
  const top=document.createElement("span");top.className="plan-card-top";
  const name=document.createElement("strong");name.textContent=plan.name;
  const tier=document.createElement("small");tier.textContent=plan.tier_code==="essential"?"EVERYDAY":"EXPANDED";
  top.append(name,tier);
  const price=document.createElement("span");price.className="plan-card-price";price.textContent=money(plan.price_cents);
  const per=document.createElement("small");per.textContent=" / month";price.append(per);
  const copy=document.createElement("p");copy.className="plan-card-copy";copy.textContent=plan.description||"Monthly SOUTHSTAR membership.";
  const bottom=document.createElement("span");bottom.className="plan-card-bottom";
  const cadence=document.createElement("span");cadence.textContent="ONE MONTH";
  const label=document.createElement("strong");label.textContent="CHOOSE";
  bottom.append(cadence,label);
  card.append(top,price,copy,bottom);
  card.addEventListener("click",()=>selectPlan(plan,card));
  grid.append(card);
 }
 const preferred=active.find(plan=>plan.id===profile?.subscription?.plan_id)||active[0];
 const preferredButton=[...grid.querySelectorAll(".plan-card")][active.indexOf(preferred)];
 if(preferredButton)selectPlan(preferred,preferredButton);
}
function showPendingCheckout(pending){
 planPicker.hidden=true;
 pendingPanel.hidden=false;
 document.querySelector("#pending-plan").textContent=pending.plan_name+" · "+money(pending.price_cents)+" per month";
 document.querySelector("#resume-payment").href=pending.checkout_url;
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
  setMessage("Payment not confirmed yet",error.message||"Your access will return once InfinitePay confirms this payment.");
  setStatus("Access remains paused until the payment is verified.","error");
  document.querySelector("#retry-verification").hidden=false;
 }
}
async function renew(){
 const button=document.querySelector("#renew-button");
 if(!selectedPlanId.value)return;
 button.disabled=true;
 setStatus("Creating your secure renewal checkout…");
 try{
  const result=await api("/subscriptions/renew",{method:"POST",body:JSON.stringify({planId:selectedPlanId.value})});
  if(!result.checkoutUrl)throw new Error("The payment service did not return a checkout link.");
  const url=new URL(result.checkoutUrl);
  if(url.protocol!=="https:"||url.hostname!=="checkout.infinitepay.com.br")throw new Error("The payment service returned an unexpected checkout address.");
  setStatus("Opening InfinitePay checkout…","online");
  window.location.assign(url.href);
 }catch(error){
  setStatus(error.message,"error");
  button.disabled=false;
 }
}
document.querySelector("#renew-button").addEventListener("click",renew);
document.querySelector("#retry-verification").addEventListener("click",verifyRenewalPayment);
document.querySelector("#signout-button").addEventListener("click",async()=>{
 try{await api("/auth/logout",{method:"POST"});}catch{}
 sessionStorage.removeItem(TOKEN_KEY);
 window.location.replace("/account/");
});
(async()=>{
 const year=new Date().getFullYear(); 
 const token=sessionStorage.getItem(TOKEN_KEY);
 if(!token){window.location.replace("/account/");return;}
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

import { coreRequest as api } from "./shared/core-api.js?v=auth-session-broadcast-v1";
await window.SouthstarLanguage?.ready;
const params=new URLSearchParams(window.location.search),status=document.querySelector("#service-status"),statusText=document.querySelector("#service-status-text");
const planPicker=document.querySelector("#plan-picker"),paymentResult=document.querySelector("#payment-result");
let profile=null,plans=[],selectedPlanId="";
const setStatus=(message,kind="")=>{statusText.textContent=message;status.classList.remove("is-online","is-error");if(kind)status.classList.add("is-"+kind);};
const locale=()=>window.SouthstarLanguage?.getLanguage()||document.documentElement.lang||"en-CA";
const money=value=>new Intl.NumberFormat(locale(),{style:"currency",currency:"BRL"}).format(Number(value)/100);
const date=value=>{if(!value)return "Not recorded";const d=new Date(value);return Number.isNaN(d.getTime())?"Not recorded":new Intl.DateTimeFormat(locale(),{dateStyle:"medium",timeZone:"America/Fortaleza"}).format(d);};
function setMessage(title,description,kind=""){document.querySelector("#result-title").textContent=title;document.querySelector("#result-description").textContent=description;paymentResult.hidden=false;paymentResult.classList.toggle("is-success",kind==="success");document.querySelector("#result-symbol").textContent=kind==="success"?"✓":"◷";}
function selectPlan(plan,button){if(plan.is_purchasable!==true)return;selectedPlanId=plan.id;document.querySelectorAll(".plan-card").forEach(card=>card.setAttribute("aria-pressed","false"));button.setAttribute("aria-pressed","true");document.querySelector("#renew-button").disabled=false;}
function renderPlans(){
 const grid=document.querySelector("#plan-grid");grid.replaceChildren();
 const available=plans.filter(plan=>plan.is_active&&plan.is_purchasable===true&&plan.code==="essential-monthly"&&plan.billing_interval==="monthly");
 if(available.length!==1)throw new Error("The Essential renewal plan is not currently available.");
 const plan=available[0],card=document.createElement("button");card.type="button";card.className="plan-card";card.setAttribute("aria-pressed","false");
 const top=document.createElement("span");top.className="plan-card-top";const name=document.createElement("strong");name.textContent=plan.name;
 const tier=document.createElement("small");tier.textContent="INDIVIDUAL MEMBERSHIP";top.append(name,tier);
 const price=document.createElement("span");price.className="plan-card-price";price.textContent=money(plan.price_cents);
 const cadence=document.createElement("small");cadence.textContent=" · 30 days · one-time payment";price.append(cadence);
 const copy=document.createElement("p");copy.className="plan-card-copy";copy.textContent="One-time R$ 15 payment for 30 days of Essential access. Renewal is manual.";
 const meta=document.createElement("small");meta.className="plan-card-meta";meta.textContent="4 Southstabr areas";
 const bottom=document.createElement("span");bottom.className="plan-card-bottom";const period=document.createElement("span");period.textContent="30 DAYS";
 const label=document.createElement("strong");label.textContent="CHOOSE";bottom.append(period,label);
 card.append(top,price,copy,meta,bottom);card.addEventListener("click",()=>selectPlan(plan,card));grid.append(card);selectPlan(plan,card);
}
function showPendingCheckout(){window.location.replace("/account/?payment=pending");}
async function refreshPayment(){
 try{const result=await api("/payments/current");
  if(result.status==="approved"){setMessage("Payment confirmed","Stripe has confirmed your payment. Your 30-day membership is active again.","success");setStatus("Access restored.","online");window.setTimeout(()=>window.location.replace("/dashboard/"),900);return;}
  if(result.status==="pending"){showPendingCheckout();return;}
  setMessage("Payment not confirmed yet","Southstabr Core is still waiting for Stripe’s signed confirmation.");setStatus("Access remains paused until confirmation.","error");
 }catch(error){setMessage("Payment status unavailable",error.message||"Sign in again to check your payment.");setStatus("The payment status could not be loaded.","error");}
}
async function renew(){
 const button=document.querySelector("#renew-button");if(!selectedPlanId)return;button.disabled=true;setStatus("Creating your Stripe renewal checkout…");
 try{const result=await api("/subscriptions/renew",{method:"POST",body:JSON.stringify({planId:selectedPlanId})});if(result.status!=="awaiting_payment")throw new Error("Southstabr Core did not prepare a Stripe checkout.");setStatus("Opening secure Stripe checkout…","online");window.location.assign("/account/?payment=pending");}
 catch(error){setStatus(error.message,"error");button.disabled=false;}
}
document.querySelector("#renew-button").addEventListener("click",renew);
document.querySelector("#retry-verification").addEventListener("click",refreshPayment);
document.querySelector("#signout-button")?.addEventListener("click",async event=>{const button=event.currentTarget;button.disabled=true;button.textContent="Signing out…";try{await api("/auth/logout",{method:"POST"});window.location.replace("/");}catch{button.disabled=false;button.textContent="Sign out";setStatus("Could not end your session. Try again.","error");}});
(async()=>{
 document.querySelector("#year")?.replaceChildren(document.createTextNode(String(new Date().getFullYear())));
 document.querySelector("#service-status-text").textContent="Checking your membership…";
 if(params.get("payment")==="return"){window.location.replace("/account/?payment=return");return;}
 try{profile=await api("/auth/me");if(profile.access?.status==="active"){window.location.replace("/dashboard/");return;}
  document.querySelector("#renewal-username").textContent=(profile.user?.username||"YOUR MEMBERSHIP").toUpperCase();
  document.querySelector("#previous-plan").textContent=profile.subscription?.plan_name||"No previous plan";
  document.querySelector("#previous-end").textContent=date(profile.subscription?.current_period_end);
  if(profile.pendingCheckout?.checkout_url){showPendingCheckout();return;}
  setStatus("Your 30-day membership needs renewal.","error");const data=await api("/plans");plans=Array.isArray(data.plans)?data.plans:[];renderPlans();
 }catch(error){setStatus(error.message||"We could not verify your membership.","error");planPicker.hidden=true;}
})();

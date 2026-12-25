const API_BASE="https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const TOKEN_KEY="southstar_hub_session";
const params=new URLSearchParams(window.location.search);
const mode=params.get("mode")==="register"?"register":"login";
const serviceStatus=document.querySelector("#service-status");
const serviceStatusText=document.querySelector("#service-status-text");
const signInView=document.querySelector("#signin-view");
const registerView=document.querySelector("#register-view");
const planGrid=document.querySelector("#plan-grid");
const registerFields=document.querySelector("#register-fields");
const selectedPlanInput=document.querySelector("#register-plan");
const registerSubmit=document.querySelector("#register-submit");
const paymentReturn=document.querySelector("#payment-return");
const year=document.querySelector("#year");
if(year)year.textContent=String(new Date().getFullYear());
signInView.hidden=mode!=="login";
registerView.hidden=mode!=="register";
document.querySelector("#page-title").innerHTML=mode==="register"?"New here?<br><span>Welcome in.</span>":"Welcome<br><span>back.</span>";
document.querySelector("#page-intro").textContent=mode==="register"
?"Start with one account for the tools and experiences in the SOUTHSTAR ecosystem."
:"A considered home for the tools you use every day. Sign in to pick up where you left off.";
function setMessage(element,message,type=""){element.textContent=message;element.className="form-message"+(type?" is-"+type:"");}
function setStatus(message,type=""){serviceStatusText.textContent=message;serviceStatus.classList.remove("is-online","is-error");if(type)serviceStatus.classList.add("is-"+type);}
async function api(path,options={}){
 const headers=new Headers(options.headers||{});
 if(options.body)headers.set("Content-Type","application/json");
 const token=sessionStorage.getItem(TOKEN_KEY);
 if(token)headers.set("Authorization","Bearer "+token);
 const response=await fetch(API_BASE+path,{...options,headers,mode:"cors",cache:"no-store",credentials:"omit"});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok){const error=new Error(data.message||"The request could not be completed.");error.code=data.error||"request_failed";error.status=response.status;throw error;}
 return data;
}
function formatPrice(plan){
 if(plan.price_cents===null||plan.price_cents===undefined)return "Pricing to be announced";
 return (Number(plan.price_cents)/100).toLocaleString("en-CA",{style:"currency",currency:plan.currency||"BRL"});
}
function selectPlan(plan,button,card){
 selectedPlanInput.value=plan.id;
 planGrid.querySelectorAll(".plan-price-button").forEach(item=>item.setAttribute("aria-pressed","false"));
 button.setAttribute("aria-pressed","true");
 planGrid.querySelectorAll(".plan-card").forEach(item=>item.classList.remove("is-selected"));
 card.classList.add("is-selected");
 registerSubmit.disabled=false;
}
function renderPlans(plans){
 planGrid.replaceChildren();
 const ordered=["essential","plus","professional","premium","complete"];
 const names={essential:"Essential",plus:"Plus",professional:"Professional",premium:"Premium",complete:"Complete"};
 const descriptions={
  essential:"Everyday tools, including LEXORA and SPANTIAL.",
  plus:"A broader set of tools as the ecosystem grows.",
  professional:"More room to work across SOUTHSTAR.",
  premium:"A more extensive collection of digital systems.",
  complete:"The most comprehensive SOUTHSTAR experience."
 };
 for(const tierCode of ordered){
  const variants=plans.filter(plan=>plan.tier_code===tierCode);
  const card=document.createElement("article");
  card.className="plan-card"+(variants.some(plan=>plan.is_active)?" is-available":" is-locked");
  const header=document.createElement("div");header.className="plan-card-title";
  const title=document.createElement("strong");title.textContent=names[tierCode];
  const state=document.createElement("span");state.className="plan-card-state";state.textContent=variants.some(plan=>plan.is_active)?"AVAILABLE":"COMING SOON";
  header.append(title,state);card.append(header);
  const desc=document.createElement("p");desc.className="plan-card-desc";desc.textContent=descriptions[tierCode];card.append(desc);
  if(variants.some(plan=>plan.is_active)){
   const choices=document.createElement("div");choices.className="plan-price-options";
   for(const plan of variants.filter(item=>item.is_active)){
    const button=document.createElement("button");button.type="button";button.className="plan-price-button";
    button.setAttribute("aria-pressed","false");
    const strong=document.createElement("strong");strong.textContent=formatPrice(plan);
    const caption=document.createElement("span");caption.textContent=plan.billing_interval==="yearly"?"per year":"per month";
    button.append(strong,caption);
    button.addEventListener("click",()=>selectPlan(plan,button,card));
    choices.append(button);
   }
   card.append(choices);
  }else{
   const price=variants.find(item=>item.price_cents!==null);
   const priceLine=document.createElement("div");priceLine.className="plan-unavailable-price";
   priceLine.textContent=price?formatPrice(price)+" / month":"Pricing to be announced";
   card.append(priceLine);
  }
  planGrid.append(card);
 }
 const first=plans.find(plan=>plan.tier_code==="essential"&&plan.is_active&&plan.billing_interval==="monthly");
 if(first){const card=planGrid.querySelector(".plan-card.is-available");const button=card?.querySelector(".plan-price-button");if(button)selectPlan(first,button,card);}
 if(!first){registerFields.disabled=true;setStatus("HUB is connected, but the Essential plan is not available.", "error");}
}
async function loadPlans(){
 try{
  const result=await api("/plans");
  if(!Array.isArray(result.plans)||!result.plans.length)throw new Error("No subscription plans have been published yet.");
  renderPlans(result.plans);
  registerFields.disabled=false;
  registerSubmit.disabled=!selectedPlanInput.value;
  setStatus("Connected to SOUTHSTAR account services.","online");
 }catch(error){
  registerFields.disabled=true;
  setStatus(error.message||"SOUTHSTAR account services are unavailable.","error");
 }
}
document.querySelector("#signin-form").addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget;const message=document.querySelector("#signin-message");setMessage(message,"");
 if(!form.reportValidity())return;
 const button=form.querySelector("button[type=submit]");button.disabled=true;
 try{
  const result=await api("/auth/login",{method:"POST",body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});
  sessionStorage.setItem(TOKEN_KEY,result.accessToken);
  window.location.replace("/dashboard/");
 }catch(error){setMessage(message,error.message,"error");if(error.status===401)sessionStorage.removeItem(TOKEN_KEY);}
 finally{button.disabled=false;}
});
document.querySelector("#register-form").addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget;const message=document.querySelector("#register-message");setMessage(message,"");
 if(registerFields.disabled||!selectedPlanInput.value||!form.reportValidity())return;
 const button=registerSubmit;button.disabled=true;
 try{
  const result=await api("/checkout/create",{method:"POST",body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value,planId:selectedPlanInput.value})});
  if(!result.checkoutUrl)throw new Error("InfinitePay did not return a checkout link.");
  setMessage(message,"Your secure checkout is ready. Opening InfinitePay…","success");
  window.location.assign(result.checkoutUrl);
 }catch(error){setMessage(message,error.message,"error");button.disabled=false;}
});
async function verifyCheckoutReturn(){
 if(params.get("payment")!=="return")return;
 paymentReturn.hidden=false;signInView.hidden=true;registerView.hidden=true;
 const title=document.querySelector("#return-title"),copy=document.querySelector("#return-copy");
 setStatus("Checking your payment directly with InfinitePay…");
 try{
  const result=await api("/payments/verify",{method:"POST",body:JSON.stringify({
   order_nsu:params.get("order_nsu")||"",transaction_nsu:params.get("transaction_nsu")||"",
   slug:params.get("slug")||"",receipt_url:params.get("receipt_url")||"",capture_method:params.get("capture_method")||""
  })});
  title.textContent="Payment confirmed";copy.textContent=result.message||"Your account is active. You can now sign in.";
  setStatus("Your payment has been confirmed.","online");
 }catch(error){
  title.textContent="Payment is being checked";copy.textContent=error.message||"Your account will be activated automatically once InfinitePay confirms the payment.";
  setStatus(copy.textContent,"error");
 }finally{window.history.replaceState({},document.title,window.location.pathname);}
}
(async()=>{
 if(sessionStorage.getItem(TOKEN_KEY)){
  try{await api("/auth/me");window.location.replace("/dashboard/");return;}
  catch{sessionStorage.removeItem(TOKEN_KEY);}
 }
 if(mode==="register")await loadPlans();
 else setStatus("Enter your account details to continue.");
 await verifyCheckoutReturn();
})();

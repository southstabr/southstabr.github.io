const API_BASE="https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const TOKEN_KEY="southstar_hub_session";
const status=document.querySelector("#service-status");
const statusText=document.querySelector("#service-status-text");
const form=document.querySelector("#register-form");
const fields=document.querySelector("#register-fields");
const planGrid=document.querySelector("#plan-grid");
const planInput=document.querySelector("#register-plan");
const submitButton=document.querySelector("#register-submit");
const message=document.querySelector("#register-message");
const setStatus=(text,kind="")=>{
 statusText.textContent=text;
 status.classList.remove("is-online","is-error");
 if(kind)status.classList.add("is-"+kind);
};
const setMessage=(text,kind="")=>{
 message.textContent=text;
 message.className="form-message"+(kind?" is-"+kind:"");
};
const setInvalid=(input,invalid)=>{
 input.classList.toggle("is-invalid",invalid);
 if(invalid)input.setAttribute("aria-invalid","true");
 else input.removeAttribute("aria-invalid");
};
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
const money=value=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"BRL"}).format(Number(value)/100);
function choosePlan(plan,button){
 planInput.value=plan.id;
 for(const item of planGrid.querySelectorAll(".plan-card"))item.setAttribute("aria-pressed","false");
 button.setAttribute("aria-pressed","true");
 submitButton.disabled=false;
}
function renderPlans(plans){
 planGrid.replaceChildren();
 const active=plans.filter(plan=>plan.is_active&&plan.billing_interval==="monthly").sort((a,b)=>Number(a.price_cents)-Number(b.price_cents));
 if(active.length!==2)throw new Error("The HUB must have exactly two active monthly plans. Please contact support.");
 for(const plan of active){
  const button=document.createElement("button");
  button.type="button";
  button.className="plan-card";
  button.setAttribute("aria-pressed","false");
  const header=document.createElement("span");
  header.className="plan-card-title";
  const name=document.createElement("strong");
  name.textContent=plan.name;
  const marker=document.createElement("span");
  marker.className="plan-card-state";
  marker.textContent=plan.tier_code==="essential"?"EVERYDAY ACCESS":"EXPANDED ACCESS";
  header.append(name,marker);
  const price=document.createElement("span");
  price.className="plan-card-price";
  price.textContent=money(plan.price_cents);
  const per=document.createElement("small");
  per.textContent=" / month";
  price.append(per);
  const description=document.createElement("span");
  description.className="plan-card-desc";
  description.textContent=plan.description||"Access to SOUTHSTAR systems.";
  const footer=document.createElement("span");
  footer.className="plan-card-foot";
  const cadence=document.createElement("span");
  cadence.textContent="BILLED MONTHLY";
  const label=document.createElement("strong");
  label.textContent="SELECT PLAN";
  footer.append(cadence,label);
  button.append(header,price,description,footer);
  button.addEventListener("click",()=>choosePlan(plan,button));
  planGrid.append(button);
 }
}
async function loadPlans(){
 try{
  const result=await api("/plans");
  renderPlans(result.plans||[]);
  fields.disabled=false;
  setStatus("Connected to SOUTHSTAR. Two monthly plans are available.","online");
 }catch(error){
  fields.disabled=true;
  setStatus(error.message||"Subscription plans could not be loaded.","error");
 }
}
for(const input of form.querySelectorAll("input:not([type=hidden])")){
 input.addEventListener("input",()=>setInvalid(input,false));
}
form.addEventListener("submit",async event=>{
 event.preventDefault();
 setMessage("");
 const username=form.elements.username.value.trim();
 const password=form.elements.password.value;
 const usernameInput=form.elements.username;
 const passwordInput=form.elements.password;
 const usernameValid=/^[A-Za-z0-9._-]{3,50}$/.test(username);
 const passwordValid=password.length>=10&&password.length<=128;
 const planValid=Boolean(planInput.value);
 setInvalid(usernameInput,!usernameValid);
 setInvalid(passwordInput,!passwordValid);
 if(!planValid){
  setMessage("Choose one of the two monthly plans to continue.","error");
  planGrid.querySelector(".plan-card")?.focus();
  return;
 }
 if(!usernameValid||!passwordValid){
  setMessage(!usernameValid?"Choose a username using 3–50 letters, numbers, full stops, underscores or hyphens.":"Your password must contain at least 10 characters.","error");
  (!usernameValid?usernameInput:passwordInput).focus();
  return;
 }
 submitButton.disabled=true;
 try{
  const result=await api("/checkout/create",{method:"POST",body:JSON.stringify({username,password,planId:planInput.value})});
  const checkoutUrl=new URL(result.checkoutUrl);
  if(checkoutUrl.protocol!=="https:"||!checkoutUrl.hostname.endsWith("infinitepay.com.br"))throw new Error("The payment service returned an invalid checkout address.");
  setMessage("Your secure checkout is ready. Opening InfinitePay…","success");
  setStatus("Opening InfinitePay checkout…","online");
  window.location.assign(checkoutUrl.href);
 }catch(error){
  setMessage(error.message,"error");
  setStatus("Your registration could not be completed.","error");
  submitButton.disabled=false;
 }
});
(async()=>{
 const year=document.querySelector("#year");
 if(year)year.textContent=String(new Date().getFullYear());
 if(sessionStorage.getItem(TOKEN_KEY)){
  try{await api("/auth/me");window.location.replace("/dashboard/");return;}
  catch{sessionStorage.removeItem(TOKEN_KEY);}
 }
 await loadPlans();
})();

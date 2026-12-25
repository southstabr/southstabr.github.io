import { hubRequest as api } from "./shared/hub-api.js";

const params=new URLSearchParams(window.location.search);
const status=document.querySelector("#service-status");
const statusText=document.querySelector("#service-status-text");
const message=document.querySelector("#signin-message");
const form=document.querySelector("#signin-form");
const paymentReturn=document.querySelector("#payment-return");

const setStatus=(text,kind="")=>{
  if(statusText)statusText.textContent=text;
  status?.classList.remove("is-online","is-error");
  if(kind)status?.classList.add("is-"+kind);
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

for(const input of form.querySelectorAll("input"))input.addEventListener("input",()=>setInvalid(input,false));
form.addEventListener("submit",async event=>{
  event.preventDefault();
  setMessage("");
  const username=form.elements.username.value.trim();
  const password=form.elements.password.value;
  const usernameInput=form.elements.username;
  const passwordInput=form.elements.password;
  const usernameValid=/^[A-Za-z0-9._-]{3,50}$/.test(username);
  const passwordValid=password.length>=10&&password.length<=128;
  setInvalid(usernameInput,!usernameValid);
  setInvalid(passwordInput,!passwordValid);
  if(!usernameValid||!passwordValid){
    setMessage(!usernameValid?"Enter a username using 3–50 letters, numbers, full stops, underscores or hyphens.":"Your password must contain at least 10 characters.","error");
    (!usernameValid?usernameInput:passwordInput).focus();
    return;
  }
  const button=form.querySelector("button[type=submit]");
  button.disabled=true;
  try{
    await api("/auth/login",{method:"POST",body:JSON.stringify({username,password})});
    const profile=await api("/auth/me");
    setStatus("Signed in. Opening your personal space…","online");
    window.location.replace(profile.access?.status==="active"?"/dashboard/":"/renewal/");
  }catch(error){
    setMessage(error.message||"Your username or password is incorrect.","error");
    setStatus(error.status===429?"Sign-in temporarily limited.":"Account sign-in needs attention.","error");
  }finally{
    button.disabled=false;
  }
});

function startPendingPayment(){
  const title=document.querySelector("#payment-title");
  const copy=document.querySelector("#payment-copy");
  const amount=document.querySelector("#payment-amount");
  const countdown=document.querySelector("#payment-countdown");
  const progress=document.querySelector("#payment-progress-fill");
  const checkoutLink=document.querySelector("#checkout-link");
  const state=document.querySelector("#payment-state");
  const stateText=document.querySelector("#payment-state-text");
  const instructions=document.querySelector("#payment-instructions");
  const retryLink=document.querySelector("#retry-link");
  let localDeadline=0,totalWindowMs=300000,tickTimer=null,pollTimer=null,polling=false,finished=false;
  const money=cents=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"BRL"}).format(Number(cents)/100);
  const trustedCheckoutUrl=value=>{
    try{
      const url=new URL(value),host=url.hostname.toLowerCase();
      return url.protocol==="https:"&&(host==="infinitepay.com.br"||host.endsWith(".infinitepay.com.br")||host==="infinitepay.io"||host.endsWith(".infinitepay.io"));
    }catch{return false;}
  };
  const setState=(message,kind="")=>{
    stateText.textContent=message;
    state.classList.remove("is-success","is-error");
    if(kind)state.classList.add("is-"+kind);
  };
  const stopTimers=()=>{
    if(tickTimer)clearInterval(tickTimer);
    if(pollTimer)clearInterval(pollTimer);
  };
  const showRetry=(url,message)=>{
    finished=true;stopTimers();checkoutLink.hidden=true;retryLink.hidden=false;
    retryLink.href=url||"/register/";title.textContent="Payment window closed";
    copy.textContent=message||"The five-minute payment window has expired. Start again to create a fresh checkout.";
    instructions.hidden=true;setState("A new payment link is required.","error");
  };
  const showApproved=()=>{
    if(finished)return;
    finished=true;stopTimers();checkoutLink.hidden=true;retryLink.hidden=true;
    title.textContent="Payment confirmed";
    copy.textContent="InfinitePay has confirmed your payment. Your SOUTHSTAR membership is now active.";
    instructions.textContent="Your secure session is ready. Opening your SOUTHSTAR space…";
    setState("Payment independently verified.","success");countdown.textContent="PAID";progress.style.width="100%";
    window.setTimeout(()=>window.location.replace("/dashboard/"),1100);
  };
  const updateTimer=()=>{
    if(!localDeadline||finished)return;
    const remaining=Math.max(0,localDeadline-Date.now());
    const seconds=Math.max(0,Math.ceil(remaining/1000));
    countdown.textContent=[Math.floor(seconds/60),seconds%60].map(value=>String(value).padStart(2,"0")).join(":");
    progress.style.width=(Math.max(0,Math.min(1,remaining/totalWindowMs))*100)+"%";
    if(remaining===0){checkoutLink.hidden=true;setState("Time reached. Checking whether your payment was completed…");}
  };
  const showPending=data=>{
    if(!trustedCheckoutUrl(data.checkoutUrl)){showRetry("/register/","The payment service returned an invalid checkout address. Start again or contact support.");return;}
    const dueAt=Date.parse(data.dueAt),serverNow=Date.parse(data.serverNow);
    if(!Number.isFinite(dueAt)||!Number.isFinite(serverNow)){setState("The payment timer could not be verified. Reload this page to reconnect.","error");return;}
    totalWindowMs=Math.max(1000,dueAt-serverNow);localDeadline=Date.now()+totalWindowMs;
    amount.textContent=money(data.amountCents);checkoutLink.href=data.checkoutUrl;checkoutLink.hidden=false;
    retryLink.hidden=true;instructions.hidden=false;title.textContent="Complete your payment";
    copy.textContent="Open the secure InfinitePay checkout in a new tab. Keep this page open to follow the payment window and confirmation.";
    setState("Waiting for payment confirmation…");updateTimer();
    if(!tickTimer)tickTimer=window.setInterval(updateTimer,1000);
  };
  const refreshPayment=async()=>{
    if(polling||finished)return;
    polling=true;
    try{
      const result=await api("/payments/current");
      if(result.status==="approved"){showApproved();return;}
      if(result.status==="expired"||result.status==="unavailable"){showRetry(result.retryUrl,result.message);return;}
      if(result.status==="preparing"){amount.textContent=money(result.amountCents);setState("Your payment link is being prepared…");return;}
      if(result.status==="pending")showPending(result);
    }catch(error){
      if(error.status===401||error.status===404){
        finished=true;stopTimers();checkoutLink.hidden=true;retryLink.hidden=false;
        retryLink.href=error.status===401?"/account/":"/register/";
        title.textContent="Payment session unavailable";copy.textContent=error.message||"Return to SOUTHSTAR HUB to restart your payment.";
        setState("The payment session could not be loaded.","error");
      }else setState("Connection interrupted. The HUB will keep checking…","error");
    }finally{polling=false;}
  };
  void refreshPayment();
  pollTimer=window.setInterval(()=>void refreshPayment(),4000);
}

async function showPendingPayment(){
  document.title="Complete payment — SOUTHSTAR HUB";
  document.querySelector(".access-hero").hidden=true;
  document.querySelector("#service-status").hidden=true;
  document.querySelector("#signin-view").hidden=true;
  paymentReturn.hidden=true;
  document.querySelector("#payment-pending").hidden=false;
  startPendingPayment();
}

async function verifyCheckoutReturn(){
  document.querySelector("#signin-view").hidden=true;
  paymentReturn.hidden=false;
  setStatus("Checking your payment directly with InfinitePay…");
  const title=document.querySelector("#return-title");
  const copy=document.querySelector("#return-copy");
  try{
    const result=await api("/payments/verify",{method:"POST",body:JSON.stringify({
      order_nsu:params.get("order_nsu")||"",
      transaction_nsu:params.get("transaction_nsu")||"",
      slug:params.get("slug")||"",
      receipt_url:params.get("receipt_url")||"",
      capture_method:params.get("capture_method")||""
    })});
    if(result.signedIn===false){
      title.textContent="Payment confirmed";
      copy.textContent=(result.message||"Your account is active.")+" Continue to sign in with your username and password.";
      setStatus("Payment verified. Sign in to continue.","online");
      window.history.replaceState({},document.title,window.location.pathname);
      return;
    }
    const profile=await api("/auth/me");
    if(profile.access?.status==="active"){
      title.textContent="Payment confirmed";
      copy.textContent=result.message||"Your account is active. Opening SOUTHSTAR HUB…";
      setStatus("Payment verified. Your account is active.","online");
      window.history.replaceState({},document.title,window.location.pathname);
      window.setTimeout(()=>window.location.replace("/dashboard/"),900);
      return;
    }
    throw new Error("The payment is confirmed, but account access is not yet active. Please sign in again.");
  }catch(error){
    if(error.status===403 && error.code==="checkout_session_mismatch"){
      title.textContent="Payment confirmed";
      copy.textContent=error.message+" Sign in with the correct account to continue.";
      setStatus("Payment verified. Account sign-in is required.","online");
    }else{
      title.textContent="Payment is being checked";
      copy.textContent=error.message||"Your account will activate automatically once InfinitePay confirms the payment.";
      setStatus(copy.textContent,"error");
    }
  }finally{
    window.history.replaceState({},document.title,window.location.pathname);
  }
}

(async()=>{
  const year=document.querySelector("#year");
  if(year)year.textContent=String(new Date().getFullYear());
  if(params.get("mode")==="register"){window.location.replace("/register/");return;}
  if(params.get("payment")==="pending"){await showPendingPayment();return;}
  if(params.get("payment")==="return"){await verifyCheckoutReturn();return;}
  try{
    const profile=await api("/auth/me");
    window.location.replace(profile.access?.status==="active"?"/dashboard/":"/renewal/");
  }catch(error){
    if(error.status===401)setStatus("Your account is ready when you are.");
    else setStatus(error.message||"The HUB could not verify your session.","error");
  }
})();

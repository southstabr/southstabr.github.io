import { hubRequest as api } from "./shared/hub-api.js";

export function startPaymentStatus(){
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

  let localDeadline=0;
  let totalWindowMs=300000;
  let tickTimer=null;
  let pollTimer=null;
  let polling=false;
  let finished=false;

  const money=cents=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"BRL"}).format(Number(cents)/100);
  const trustedCheckoutUrl=value=>{
    try{
      const url=new URL(value);
      const host=url.hostname.toLowerCase();
      return url.protocol==="https:"&&(
        host==="infinitepay.com.br"||host.endsWith(".infinitepay.com.br")||
        host==="infinitepay.io"||host.endsWith(".infinitepay.io")
      );
    }catch{return false;}
  };
  function setState(message,kind=""){
    stateText.textContent=message;
    state.classList.remove("is-success","is-error");
    if(kind)state.classList.add("is-"+kind);
  }
  function showRetry(url,message){
    finished=true;
    checkoutLink.hidden=true;
    retryLink.hidden=false;
    retryLink.href=url||"/register/";
    title.textContent="Payment window closed";
    copy.textContent=message||"The five-minute payment window has expired. Start again to create a fresh checkout.";
    instructions.hidden=true;
    setState("A new payment link is required.","error");
    if(tickTimer)clearInterval(tickTimer);
    if(pollTimer)clearInterval(pollTimer);
  }
  function showApproved(){
    if(finished)return;
    finished=true;
    checkoutLink.hidden=true;
    retryLink.hidden=true;
    title.textContent="Payment confirmed";
    copy.textContent="InfinitePay has confirmed your payment. Your SOUTHSTAR membership is now active.";
    instructions.textContent="Your secure session is ready. Opening your SOUTHSTAR space…";
    setState("Payment independently verified.","success");
    countdown.textContent="PAID";
    progress.style.width="100%";
    if(tickTimer)clearInterval(tickTimer);
    if(pollTimer)clearInterval(pollTimer);
    window.setTimeout(()=>window.location.replace("/dashboard/"),1100);
  }
  function formatTime(milliseconds){
    const seconds=Math.max(0,Math.ceil(milliseconds/1000));
    const minutes=Math.floor(seconds/60);
    const remainder=seconds%60;
    return [minutes,remainder].map(value=>String(value).padStart(2,"0")).join(":");
  }
  function updateTimer(){
    if(!localDeadline||finished)return;
    const remaining=Math.max(0,localDeadline-Date.now());
    countdown.textContent=formatTime(remaining);
    progress.style.width=(Math.max(0,Math.min(1,remaining/totalWindowMs))*100)+"%";
    if(remaining===0){
      checkoutLink.hidden=true;
      setState("Time reached. Checking whether your payment was completed…");
    }
  }
  function showPending(data){
    if(!trustedCheckoutUrl(data.checkoutUrl)){
      showRetry("/register/","The payment service returned an invalid checkout address. Start again or contact support.");
      return;
    }
    const dueAt=Date.parse(data.dueAt);
    const serverNow=Date.parse(data.serverNow);
    if(!Number.isFinite(dueAt)||!Number.isFinite(serverNow)){
      setState("The payment timer could not be verified. Reload this page to reconnect.","error");
      return;
    }
    totalWindowMs=Math.max(1000,dueAt-serverNow);
    localDeadline=Date.now()+totalWindowMs;
    amount.textContent=money(data.amountCents);
    checkoutLink.href=data.checkoutUrl;
    checkoutLink.hidden=false;
    retryLink.hidden=true;
    instructions.hidden=false;
    title.textContent="Complete your payment";
    copy.textContent="Open the secure InfinitePay checkout in a new tab. Keep this page open to follow the payment window and confirmation.";
    setState("Waiting for payment confirmation…");
    updateTimer();
    if(!tickTimer)tickTimer=window.setInterval(updateTimer,1000);
  }
  async function refreshPayment(){
    if(polling||finished)return;
    polling=true;
    try{
      const result=await api("/payments/current");
      if(result.status==="approved"){showApproved();return;}
      if(result.status==="expired"){showRetry(result.retryUrl,result.message);return;}
      if(result.status==="unavailable"){showRetry(result.retryUrl,result.message);return;}
      if(result.status==="preparing"){
        amount.textContent=money(result.amountCents);
        setState("Your payment link is being prepared…");
        return;
      }
      if(result.status==="pending")showPending(result);
    }catch(error){
      if(error.status===401||error.status===404){
        finished=true;
        checkoutLink.hidden=true;
        retryLink.hidden=false;
        retryLink.href=error.status===401?"/account/":"/register/";
        title.textContent="Payment session unavailable";
        copy.textContent=error.message||"Return to SOUTHSTAR HUB to restart your payment.";
        setState("The payment session could not be loaded.","error");
        if(pollTimer)clearInterval(pollTimer);
        if(tickTimer)clearInterval(tickTimer);
      }else{
        setState("Connection interrupted. The HUB will keep checking…","error");
      }
    }finally{
      polling=false;
    }
  }
  void refreshPayment();
  pollTimer=window.setInterval(()=>void refreshPayment(),4000);
}

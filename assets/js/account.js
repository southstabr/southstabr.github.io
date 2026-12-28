import { hubRequest as api } from "./shared/hub-api.js?v=auth-session-broadcast-v1";

const params=new URLSearchParams(window.location.search);
const status=document.querySelector("#service-status");
const statusText=document.querySelector("#service-status-text");
const message=document.querySelector("#signin-message");
const form=document.querySelector("#signin-form");
const paymentReturn=document.querySelector("#payment-return");

const setStatus=(text,kind="")=>{
  if(statusText)statusText.textContent=text;
  if(status)status.hidden=!text;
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

async function verifyCheckoutReturn(){
 document.querySelector("#signin-view").hidden=true;
 paymentReturn.hidden=false;
 const title=document.querySelector("#return-title"),copy=document.querySelector("#return-copy");
 title.textContent="Checking your payment";
 copy.textContent="The HUB is checking the Stripe payment record. Access is granted only after verification.";
 setStatus("Checking your payment with Stripe…");
 try{
  const p=await api("/payments/current");
  if(p.status==="approved"){
   const profile=await api("/auth/me");
   if(profile.access?.status==="active"){
    title.textContent="Payment confirmed";
    copy.textContent="Stripe has confirmed your payment. Your SOUTHSTABR membership is active.";
    setStatus("Payment verified. Your account is active.","online");
    history.replaceState({},document.title,location.pathname);
    setTimeout(()=>location.replace("/dashboard/"),800);return;
   }
  }
  if(p.status==="pending"||p.status==="preparing"){
   title.textContent="Payment is being confirmed";
   copy.textContent="The HUB has not received a verified payment confirmation yet. Returning to the payment-status page.";
   setStatus("Waiting for Stripe confirmation…");
   setTimeout(()=>location.replace("/account/?payment=pending"),1200);return;
  }
  title.textContent="Payment not confirmed";
  copy.textContent="The payment has not been verified. Access remains inactive until Stripe confirms the transaction.";
  setStatus("No verified payment is recorded for this account.","error");
 }catch(error){
  title.textContent="Payment status unavailable";
  copy.textContent=error.message||"The HUB could not load the payment status. Sign in with the account used to start checkout.";
  setStatus("The payment session could not be verified.","error");
 }
}

(async()=>{
  const year=document.querySelector("#year");
  if(year)year.textContent=String(new Date().getFullYear());
  if(params.get("mode")==="register"){window.location.replace("/register/");return;}
  if(params.get("payment")==="return")await verifyCheckoutReturn();
})();

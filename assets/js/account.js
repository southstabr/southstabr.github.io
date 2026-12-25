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

async function showPendingPayment(){
  document.title="Complete payment — SOUTHSTAR HUB";
  document.querySelector(".access-hero").hidden=true;
  document.querySelector("#service-status").hidden=true;
  document.querySelector("#signin-view").hidden=true;
  paymentReturn.hidden=true;
  document.querySelector("#payment-pending").hidden=false;
  const paymentModule=await import("./payment.js");
  paymentModule.startPaymentStatus();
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

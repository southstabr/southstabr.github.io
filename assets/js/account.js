const API_BASE="https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const TOKEN_KEY="southstar_hub_session";
const params=new URLSearchParams(window.location.search);
const status=document.querySelector("#service-status");
const statusText=document.querySelector("#service-status-text");
const message=document.querySelector("#signin-message");
const form=document.querySelector("#signin-form");
const paymentReturn=document.querySelector("#payment-return");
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
  const result=await api("/auth/login",{method:"POST",body:JSON.stringify({username,password})});
  sessionStorage.setItem(TOKEN_KEY,result.accessToken);
  const profile=await api("/auth/me");
  if(profile.access?.status==="active"){
   setStatus("Signed in. Opening your personal space…","online");
   window.location.replace("/dashboard/");
  }else{
   setStatus("Your membership needs renewal. Opening the renewal page…","error");
   window.location.replace("/renewal/");
  }
 }catch(error){
  if(error.code==="account_pending")setMessage("Your payment is still awaiting confirmation. Your account will become available once InfinitePay verifies it.","error");
  else setMessage(error.message,"error");
  setStatus("Account sign-in needs attention.","error");
  if(error.status===401)sessionStorage.removeItem(TOKEN_KEY);
 }finally{
  button.disabled=false;
 }
});
async function verifyCheckoutReturn(){
 if(params.get("payment")!=="return")return;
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
  title.textContent="Payment confirmed";
  copy.textContent=result.message||"Your account is active. You can now sign in.";
  setStatus("Your payment has been confirmed.","online");
 }catch(error){
  title.textContent="Payment is being checked";
  copy.textContent=error.message||"Your account will activate automatically once InfinitePay confirms the payment.";
  setStatus(copy.textContent,"error");
 }finally{
  window.history.replaceState({},document.title,window.location.pathname);
 }
}
(async()=>{
 const year=document.querySelector("#year");
 if(year)year.textContent=String(new Date().getFullYear());
 if(params.get("mode")==="register"){window.location.replace("/register/");return;}
 if(params.get("payment")==="return"){await verifyCheckoutReturn();return;}
 if(sessionStorage.getItem(TOKEN_KEY)){
  try{
   const profile=await api("/auth/me");
   window.location.replace(profile.access?.status==="active"?"/dashboard/":"/renewal/");
   return;
  }catch{sessionStorage.removeItem(TOKEN_KEY);}
 }
 setStatus("Your account is ready when you are.");
})();

import { coreRequest as api } from "./shared/core-api.js?v=southstabr-core-api-v10";
const status=document.querySelector("#service-status"),statusText=document.querySelector("#service-status-text");
const message=document.querySelector("#signin-message"),form=document.querySelector("#signin-form");
const setStatus=(text,kind="")=>{if(statusText)statusText.textContent=text;if(status)status.hidden=!text;status?.classList.remove("is-online","is-error");if(kind)status?.classList.add("is-"+kind);};
const setMessage=(text,kind="")=>{message.textContent=text;message.className="form-message"+(kind?" is-"+kind:"");};
const setInvalid=(input,invalid)=>{input.classList.toggle("is-invalid",invalid);if(invalid)input.setAttribute("aria-invalid","true");else input.removeAttribute("aria-invalid");};
for(const input of form.querySelectorAll("input"))input.addEventListener("input",()=>setInvalid(input,false));
form.addEventListener("submit",async event=>{
 event.preventDefault();setMessage("");
 const username=form.elements.username.value.trim(),password=form.elements.password.value;
 const usernameInput=form.elements.username,passwordInput=form.elements.password;
 const usernameValid=/^[A-Za-z0-9._-]{3,50}$/.test(username),passwordValid=password.length>=10&&password.length<=128;
 setInvalid(usernameInput,!usernameValid);setInvalid(passwordInput,!passwordValid);
 if(!usernameValid||!passwordValid){setMessage(!usernameValid?"Enter a username using 3–50 letters, numbers, full stops, underscores or hyphens.":"Your password must contain at least 10 characters.","error");(!usernameValid?usernameInput:passwordInput).focus();return;}
 const button=form.querySelector("button[type=submit]");button.disabled=true;
 try{await api("/auth/login",{method:"POST",body:JSON.stringify({username,password})});const profile=await api("/auth/me");setStatus("Signed in. Opening your personal space…","online");window.location.replace(profile.access?.status==="active"?"/dashboard/":"/renewal/");}
 catch(error){setMessage(error.message||"Your username or password is incorrect.","error");setStatus(error.status===429?"Sign-in temporarily limited.":"Account sign-in needs attention.","error");}
 finally{button.disabled=false;}
});
(async()=>{const year=document.querySelector("#year");if(year)year.textContent=String(new Date().getFullYear());if(new URLSearchParams(window.location.search).get("mode")==="register")window.location.replace("/register/");})();

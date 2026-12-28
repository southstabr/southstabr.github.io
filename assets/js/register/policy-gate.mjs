const root=document.documentElement,button=document.getElementById("policy-entry-continue"),stage=document.querySelector(".register-stage");
if(button&&root.dataset.registerPolicyReview==="required"){
 button.dataset.policyGateReady="true";
 button.addEventListener("click",()=>{
 delete root.dataset.registerPolicyReview;
 stage?.scrollIntoView({behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"auto":"smooth",block:"start"});
 window.setTimeout(()=>document.getElementById("registration-plans-step")?.querySelector("button:not([disabled])")?.focus({preventScroll:true}),250);
 });
}

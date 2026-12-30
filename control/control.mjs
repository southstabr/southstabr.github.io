const navItems=[...document.querySelectorAll("[data-panel]")];
const title=document.querySelector("#panel-title");
const heading=document.querySelector("#panel-heading");
const content=document.querySelector("#panel-content");
const sections={
 overview:["Operational overview","Administrative data will appear here only after the owner session and protected API routes are connected. No sample customer records or fabricated metrics are displayed."],
 accounts:["Accounts","Account search, status, family membership and access review will be available after the owner-only API is implemented."],
 plans:["Plans & areas","Manage plan catalogues, area entitlements and access keys. Changes must be validated and recorded by the protected API."],
 infrastructure:["Infrastructure","Live database, shard, service and capacity information will be loaded from verified operational endpoints."],
 commercial:["Commercial","Payment configuration, policies, disputes and penalty workflows require verified owner authorization."],
 audit:["Audit log","A read-only timeline of administrative actions will be shown here when the audit endpoint is available."],
 security:["Security","Owner sessions, multi-factor authentication, access events and recovery controls will be shown here."]
};
for(const item of navItems)item.addEventListener("click",()=>{
  navItems.forEach(node=>node.classList.toggle("active",node===item));
  const [name,description]=sections[item.dataset.panel]||sections.overview;
  title.textContent=name;heading.textContent=name;
  content.replaceChildren(Object.assign(document.createElement("p"),{textContent:description}));
});
document.querySelector("#admin-login")?.addEventListener("submit",event=>{
  event.preventDefault();
  const status=document.querySelector("#auth-status");
  if(status)status.textContent="Sign-in is intentionally disabled. The API does not yet provide the exclusive owner authentication and owner-registry check required for this portal. No credentials were sent.";
});

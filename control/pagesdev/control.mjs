import { coreRequest as api } from "/assets/js/shared/core-api.js?v=southstabr-core-api-v6";

const $ = selector => document.querySelector(selector);
const gate = $("#gate-content");
const gateView = $("#gate-view");
const workspaceView = $("#workspace-view");
const pages = ["overview","contests","accounts","plans","commercial","infrastructure","audit","security"];
let owner = null;
let overviewData = null;
let currentPage = "overview";
let currentContest = null;
let currentDecision = null;
let accountSearchTimer = null;

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));
const number = value => new Intl.NumberFormat("en-CA").format(Number(value || 0));
const dateTime = value => {
  if (!value) return "Not recorded";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Not recorded" : new Intl.DateTimeFormat("en-CA",{dateStyle:"medium",timeStyle:"short"}).format(d);
};
async function request(path, options = {}) {
  return api(path,{cache:"no-store",...options});
}
async function post(path, payload) {
  return request(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
}
function setGateError(message, kind = "error") {
  const node = $("#gate-error");
  if (!node) return;
  node.className = "gate-notice" + (kind === "info" ? " is-info" : " is-error");
  node.textContent = message;
}
function updateDatabasePulse(data) {
  const pulse = $("#database-pulse-text");
  const box = $("#database-pulse");
  const names = ["DIRECTORY","ACCOUNTS A","ACCOUNTS B","ACCOUNTS C"];
  const isConnected = value => value === "connected" || value?.state === "connected";
  const connected = data?.databases
    ? names.filter(name => {
        if (name === "DIRECTORY") return isConnected(data.databases.directory);
        return isConnected(data.databases.accounts?.[name.slice(-1)]);
      }).length
    : 0;
  if (pulse) pulse.textContent = data?.databases ? connected + " of 4 data stores responding" : "Database connection status unavailable";
  if (box) box.classList.toggle("is-offline",connected !== 4);
}
function renderGate(data) {
  updateDatabasePulse(data);
  if (data.ownerConfigured) {
    gate.innerHTML = `
      <div class="gate-content">
        <div class="eyebrow">RESTRICTED AREA</div>
        <h2>Administrator sign in</h2>
        <p class="description">Use the single registered owner account and its authenticator code. Customer sessions are not accepted here.</p>
        <form id="login-form" class="gate-form">
          <label for="login-username">Username</label><input id="login-username" name="username" autocomplete="username" required placeholder="Administrator username">
          <label for="login-password">Password</label><input id="login-password" name="password" type="password" autocomplete="current-password" required placeholder="Your password">
          <label for="login-code">Authenticator code</label><input id="login-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required placeholder="6-digit code">
          <button class="button-primary" type="submit">Continue to Control <span>↗</span></button>
          <p class="form-error" id="gate-error" role="alert"></p>
        </form>
      </div>`;
    $("#login-form").addEventListener("submit",handleLogin);
    return;
  }
  if (data.ownerPendingMfa) {
    gate.innerHTML = `
      <div class="gate-content">
        <div class="eyebrow">OWNER ENROLMENT / MFA</div>
        <h2>Finish owner security setup</h2>
        <p class="description">The one administrator slot is already bound. Verify the same admin account and retrieve its pending authenticator setup key.</p>
        <form id="mfa-reveal-form" class="gate-form">
          <label for="setup-username">Administrator username</label><input id="setup-username" autocomplete="username" required>
          <label for="setup-password">Password</label><input id="setup-password" type="password" autocomplete="current-password" required>
          <button class="button-quiet" type="submit">Show authenticator setup key</button>
          <p class="form-error" id="gate-error" role="alert"></p>
        </form>
        <div id="mfa-secret-panel"></div>
      </div>`;
    $("#mfa-reveal-form").addEventListener("submit",handleMfaReveal);
    return;
  }
  if (data.setupAvailable) {
    gate.innerHTML = `
      <div class="gate-content">
        <div class="eyebrow">FIRST OWNER BINDING</div>
        <h2>Claim the existing admin account</h2>
        <p class="description">This binds the only active <code>role=admin</code> account already present across ACCOUNTS A/B/C. It does not create or promote a customer account.</p>
        <form id="bootstrap-form" class="gate-form">
          <label for="bootstrap-username">Existing admin username</label><input id="bootstrap-username" autocomplete="username" required>
          <label for="bootstrap-password">Existing admin password</label><input id="bootstrap-password" type="password" autocomplete="current-password" required>
          <button class="button-primary" type="submit">Bind the single owner <span>↗</span></button>
          <p class="form-error" id="gate-error" role="alert"></p>
        </form>
      </div>`;
    $("#bootstrap-form").addEventListener("submit",handleBootstrap);
    return;
  }
  const eligible = Number(data.eligibleAdminAccounts || 0);
  let message = "";
  if (eligible === 0) {
    message = "No active administrator account exists in the connected account databases. The three user tables currently contain zero users, including zero admin users. Create or restore the intended default admin account in the existing account system first; this portal will not invent one or promote a customer.";
  } else {
    message = "More than one active admin account was found across the account shards. The owner registry is deliberately locked until the duplicate administrator identities are reconciled.";
  }
  gate.innerHTML = `
    <div class="gate-content">
      <div class="eyebrow">OWNER IDENTITY NOT READY</div>
      <h2>Control is connected. The owner is not.</h2>
      <p class="description">The portal has queried DIRECTORY and all three account databases. A private owner identity must exist before protected actions can be enabled.</p>
      <div class="gate-notice is-info">${escapeHTML(message)}</div>
      <div class="database-mini"><span>DIRECTORY · ${data.databases?.directory || "unknown"}</span><span>ACCOUNTS A · ${data.databases?.accounts?.A || "unknown"}</span><span>ACCOUNTS B · ${data.databases?.accounts?.B || "unknown"}</span><span>ACCOUNTS C · ${data.databases?.accounts?.C || "unknown"}</span></div>
    </div>`;
}
async function refreshGate() {
  try {
    const status = await request("/admin/auth/status");
    renderGate(status);
    if (status.ownerConfigured) {
      try {
        const session = await request("/admin/auth/me");
        if (session.ok) {
          owner = session.user;
          await openWorkspace();
        }
      } catch {}
    }
  } catch (error) {
    gate.innerHTML = `<div class="gate-content"><div class="eyebrow">CONNECTION CHECK FAILED</div><h2>Could not verify the owner environment</h2><p class="description">${escapeHTML(error.message || "The Core API could not be reached.")}</p><button class="button-quiet" id="retry-status">Try again ↻</button></div>`;
    $("#retry-status").addEventListener("click",refreshGate);
    $("#database-pulse-text").textContent = "Database connection status unavailable";
  } finally {
    // Reveal only after the owner-session check has left the portal in a safe state.
    window.__southstabrReleasePreloader?.();
  }
}
async function handleBootstrap(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  const username = $("#bootstrap-username").value.trim();
  const password = $("#bootstrap-password").value;
  button.disabled = true;
  try {
    const result = await post("/admin/auth/bootstrap",{username,password});
    gate.insertAdjacentHTML("beforeend",`
      <div class="setup-secret" id="setup-secret-panel">
        <b>Authenticator setup key · save it privately</b>
        <code>${escapeHTML(result.secret)}</code>
        <a href="${escapeHTML(result.otpauthUri)}">Open in an authenticator app</a>
        <p class="description">Add this account to your authenticator, then enter the current six-digit code below. The setup key is encrypted in DIRECTORY and is shown only after verifying the existing admin password.</p>
        <form id="activate-mfa-form" class="gate-form">
          <label for="activate-code">Six-digit authenticator code</label><input id="activate-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required>
          <button class="button-primary" type="submit">Activate owner security</button>
          <p class="form-error" id="mfa-error" role="alert"></p>
        </form>
      </div>`);
    $("#activate-mfa-form").addEventListener("submit",async e=>{
      e.preventDefault();
      const submit=e.currentTarget.querySelector("button");
      submit.disabled=true;
      try {
        await post("/admin/auth/activate-mfa",{username,password,code:$("#activate-code").value});
        gate.innerHTML = `<div class="gate-notice">Owner identity and multi-factor authentication are active. Sign in with the same username, password and authenticator code.</div><button class="button-primary" id="return-login" type="button">Continue to sign in</button>`;
        $("#return-login").addEventListener("click",refreshGate);
      } catch(error) {
        const target=$("#mfa-error");
        if(target)target.textContent=error.message || "MFA verification failed.";
        submit.disabled=false;
      }
    });
  } catch (error) {
    setGateError(error.message || "The owner account could not be bound.");
    button.disabled=false;
  }
}
async function handleMfaReveal(event) {
  event.preventDefault();
  const username=$("#setup-username").value.trim();
  const password=$("#setup-password").value;
  const button=event.currentTarget.querySelector("button");
  button.disabled=true;
  try {
    const result=await post("/admin/auth/mfa-setup",{username,password});
    $("#mfa-secret-panel").innerHTML=`
      <div class="setup-secret">
        <b>Authenticator setup key · save it privately</b><code>${escapeHTML(result.secret)}</code>
        <a href="${escapeHTML(result.otpauthUri)}">Open in an authenticator app</a>
        <form id="activate-mfa-form" class="gate-form">
          <label for="activate-code">Six-digit authenticator code</label><input id="activate-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required>
          <button class="button-primary" type="submit">Activate owner security</button><p class="form-error" id="mfa-error" role="alert"></p>
        </form>
      </div>`;
    $("#activate-mfa-form").addEventListener("submit",async e=>{
      e.preventDefault();const submit=e.currentTarget.querySelector("button");submit.disabled=true;
      try{await post("/admin/auth/activate-mfa",{username,password,code:$("#activate-code").value});gate.innerHTML=`<div class="gate-notice">Owner identity and multi-factor authentication are active.</div><button class="button-primary" id="return-login" type="button">Continue to sign in</button>`;$("#return-login").addEventListener("click",refreshGate);}
      catch(error){$("#mfa-error").textContent=error.message||"MFA verification failed.";submit.disabled=false;}
    });
  } catch(error) {
    $("#gate-error").textContent=error.message||"Could not retrieve the pending MFA setup.";
    button.disabled=false;
  }
}
async function handleLogin(event) {
  event.preventDefault();
  const form=event.currentTarget;
  const button=form.querySelector("button[type=submit]");
  const payload={username:$("#login-username").value.trim(),password:$("#login-password").value,code:$("#login-code").value};
  button.disabled=true;
  try {
    const result=await post("/admin/auth/login",payload);
    owner=result.user;
    await openWorkspace();
  } catch(error) {
    $("#gate-error").textContent=error.message||"Administrator sign-in failed.";
    button.disabled=false;
  }
}
async function openWorkspace() {
  gateView.hidden=true;
  workspaceView.hidden=false;
  $("#owner-name").textContent=owner?.username||"Platform owner";
  await loadOverview();
  showPage("overview");
}
function showNotice(message,kind="success") {
  const node=$("#workspace-notice");
  node.textContent=message;
  node.className="workspace-notice"+(kind==="warning"?" warning":kind==="error"?" error":"");
  node.hidden=false;
}
function hideNotice() { $("#workspace-notice").hidden=true; }
function showPage(name) {
  if(!pages.includes(name))return;
  currentPage=name;
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page===name));
  pages.forEach(page=>$("#page-"+page).hidden=page!==name);
  const labels={overview:"Overview",contests:"Contests",accounts:"Accounts",plans:"Plans & areas",commercial:"Commercial control",infrastructure:"Infrastructure",audit:"Audit log",security:"Security"};
  $("#page-title").textContent=labels[name];
  hideNotice();
  if(name==="overview")loadOverview();
  if(name==="contests")loadContests();
  if(name==="accounts")loadAccounts($("#account-search").value.trim());
  if(name==="plans")loadPlans();
  if(name==="commercial")loadCommercial();
  if(name==="infrastructure")loadInfrastructure();
  if(name==="audit")loadAudit();
  if(name==="security")loadSecurity();
}
document.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.goto)));
async function loadOverview() {
  try {
    overviewData=await request("/admin/overview");
    const a=overviewData.databases.accounts;
    const d=overviewData.databases.directory;
    const pending=Object.values(a).reduce((sum,row)=>sum+Number(row?.pending_contests||0),0);
    $("#contest-nav-count").textContent=number(pending);
    $("#overview-metrics").innerHTML=[
      ["MAPPED ACCOUNTS",d.metrics.mapped_accounts,"Across the three account shards"],
      ["ACTIVE ACCOUNTS",d.metrics.active_accounts,"Current directory status"],
      ["ACTIVE SUBSCRIPTIONS",Object.values(a).reduce((sum,row)=>sum+Number(row?.active_subscriptions||0),0),"Paid access records"],
      ["PENDING CONTESTS",pending,"Requires manual review"]
    ].map(([label,value,sub])=>`<article class="metric-card"><span class="metric-label">${label}</span><strong class="metric-value">${number(value)}</strong><small class="metric-sub">${sub}</small></article>`).join("");
    const dbRows=[["DIRECTORY",d.state,d.metrics.mapped_accounts+" mapped accounts"],...["A","B","C"].map(shard=>["ACCOUNTS "+shard,a[shard]?.state||"unavailable",number(a[shard]?.total_users||0)+" accounts · "+number(a[shard]?.pending_contests||0)+" pending contests"])];
    $("#overview-databases").innerHTML=dbRows.map(([name,state,detail])=>`<div class="database-row"><span><b>${name}</b><small>${escapeHTML(detail)}</small></span><span class="status-pill ${state==="connected"?"":"offline"}">${state==="connected"?"CONNECTED":"UNAVAILABLE"}</span></div>`).join("");
    const counts=[];
    for(const shard of ["A","B","C"])if(a[shard])counts.push({shard,count:Number(a[shard].pending_contests||0)});
    $("#overview-contests").innerHTML=counts.some(x=>x.count>0)?counts.filter(x=>x.count>0).map(x=>`<div class="mini-queue-row"><span><b>Accounts ${x.shard}</b><small>Contests awaiting a decision</small></span><strong>${number(x.count)}</strong></div>`).join(""):`<div class="empty-state">No pending contests across the three account shards.</div>`;
  } catch(error) { showNotice(error.message||"Could not load the live overview.","error"); }
}
function renderContests(items) {
  if(!items.length){$("#contests-list").innerHTML=`<div class="empty-state">No contests match this queue. There is nothing waiting for a decision.</div>`;return;}
  $("#contests-list").innerHTML=items.map(item=>{
    const context=item.context&&typeof item.context==="object"?JSON.stringify(item.context,null,2):"No additional occurrence context was recorded.";
    return `<article class="contest-card" data-contest="${escapeHTML(item.id)}">
      <div class="contest-top"><div class="contest-person"><span class="person-mark">${escapeHTML((item.account_display_name||"A").slice(0,1).toUpperCase())}</span><span><b>${escapeHTML(item.account_display_name)}</b><small>${escapeHTML(item.account_username)} · SHARD ${escapeHTML(item.shardId)} · ${escapeHTML(item.id)}</small></span></div><span class="subtle-tag">PENDING REVIEW</span></div>
      <div class="contest-meta">Submitted ${escapeHTML(dateTime(item.submitted_at))} · Occurrence #${escapeHTML(item.occurrence_number)} · Current occurrence state: ${escapeHTML(item.occurrence_status)}</div>
      <div class="contest-reason">${escapeHTML(item.reason)}</div>
      <details class="contest-details"><summary>Occurrence details & recorded context</summary><pre>${escapeHTML("Detected: "+dateTime(item.detected_at)+"\nType: "+item.occurrence_type+"\nStatus: "+item.occurrence_status+"\n\n"+context)}</pre></details>
      <div class="contest-actions"><button class="decision-button reject" data-decision="rejected">Reject contest</button><button class="decision-button accept" data-decision="accepted">Approve contest</button></div>
    </article>`;
  }).join("");
  $("#contests-list").querySelectorAll("[data-decision]").forEach(button=>button.addEventListener("click",()=>{
    const card=button.closest("[data-contest]");
    const item=items.find(row=>row.id===card.dataset.contest);
    openReview(item,button.dataset.decision);
  }));
}
async function loadContests() {
  $("#contests-list").innerHTML=`<div class="empty-loading">Loading contest records from ACCOUNTS A, B and C…</div>`;
  try {
    const data=await request("/admin/contests?status=pending");
    $("#contest-total").textContent=number(data.total)+" PENDING";
    $("#contest-nav-count").textContent=number(data.total);
    renderContests(data.contests||[]);
  } catch(error) { $("#contests-list").innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Contest records are unavailable.")}</div>`; }
}
function openReview(item,decision) {
  currentContest=item;currentDecision=decision;
  $("#review-modal-title").textContent=decision==="accepted"?"Approve this contest":"Reject this contest";
  $("#review-modal-description").textContent=decision==="accepted"
    ?"Approval voids this occurrence and restores access where applicable. A paid penalty is not automatically refunded; it is sent to manual refund review."
    :"Rejection records your decision. The original occurrence and its active consequences remain in place.";
  $("#review-note").value="";
  $("#review-error").textContent="";
  $("#submit-review").textContent=decision==="accepted"?"Approve contest":"Reject contest";
  $("#review-modal").hidden=false;
  $("#review-note").focus();
}
function closeReview() { $("#review-modal").hidden=true;currentContest=null;currentDecision=null; }
$("#close-review-modal").addEventListener("click",closeReview);
$("#cancel-review").addEventListener("click",closeReview);
$("#submit-review").addEventListener("click",async()=>{
  if(!currentContest||!currentDecision)return;
  const note=$("#review-note").value.trim();
  if(note.length<8){$("#review-error").textContent="Add a decision note with at least eight characters.";return;}
  const button=$("#submit-review");button.disabled=true;
  try {
    const result=await post("/admin/contests/review",{contestId:currentContest.id,shardId:currentContest.shardId,decision:currentDecision,note});
    const accepted=currentDecision==="accepted";
    closeReview();
    if(!result.auditRecorded)showNotice("The contest decision was saved, but its central audit entry could not be confirmed. Check the audit log before taking another action.","warning");
    else if(accepted)showNotice("Contest approved. The occurrence was voided, active warnings withdrawn, restrictions lifted and unpaid penalties cancelled. Any paid penalty now requires a separate refund review.");
    else showNotice("Contest rejected. The decision and its review note were recorded.");
    await Promise.all([loadContests(),loadOverview()]);
  } catch(error) { $("#review-error").textContent=error.message||"The contest decision could not be saved."; }
  finally { button.disabled=false; }
});
async function loadAccounts(query="") {
  $("#accounts-list").innerHTML=`<div class="empty-loading">Loading account records…</div>`;
  try {
    const data=await request("/admin/accounts?q="+encodeURIComponent(query));
    if(!data.accounts.length){$("#accounts-list").innerHTML=`<div class="empty-state">No accounts found.</div>`;return;}
    $("#accounts-list").innerHTML=data.accounts.map(row=>`<article class="account-row"><span><b>${escapeHTML(row.display_name||row.username)}</b><small>${escapeHTML(row.username)} · ${escapeHTML(row.account_type)} · ${escapeHTML(row.id)}</small></span><span class="row-side">SHARD ${escapeHTML(row.shardId)}<br>${escapeHTML(row.status)} · ${number(row.active_subscriptions)} active plans</span></article>`).join("");
  } catch(error){$("#accounts-list").innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Account records are unavailable.")}</div>`;}
}
$("#account-search-button").addEventListener("click",()=>loadAccounts($("#account-search").value.trim()));
$("#account-search").addEventListener("keydown",event=>{if(event.key==="Enter")loadAccounts(event.currentTarget.value.trim());});
async function loadPlans() {
  $("#plans-list").innerHTML=`<div class="empty-loading">Loading plan catalogue…</div>`;
  try {
    const [data,areas]=await Promise.all([request("/admin/plans"),request("/admin/areas")]);
    $("#plans-list").innerHTML=data.plans.length?data.plans.map(plan=>`<article class="plan-card"><span class="eyebrow">${escapeHTML(plan.code)} · ${escapeHTML(plan.billing_interval)}</span><h3>${escapeHTML(plan.name)}</h3><strong class="plan-price">${new Intl.NumberFormat("en-CA",{style:"currency",currency:String(plan.currency||"BRL").trim()}).format(Number(plan.price_cents||0)/100)}</strong><p>${escapeHTML(plan.description||"No plan description.")}</p><div class="plan-areas">${(plan.areas||[]).map(area=>`<span>${escapeHTML(area.accessKey)}</span>`).join("")}</div><p>Catalogue status: ${plan.is_active?"Active":"Inactive"} · Purchasable: ${plan.is_purchasable?"Yes":"No"} · Billing mode: ${escapeHTML(plan.billing_mode||"manual")} · Recurring price: ${escapeHTML(plan.stripe_recurring_price_id||"not configured")} · Plan source: ACCOUNTS A</p></article>`).join(""):`<div class="empty-state">No plans are registered in ACCOUNTS A.</div>`;
    $("#areas-list").innerHTML=(areas.areas||[]).map(area=>`<article class="area-row"><span><b>${escapeHTML(area.display_name)}</b><small>${escapeHTML(area.access_key)} · ${escapeHTML(area.system_code)}</small></span><span class="row-side">${escapeHTML(area.operational_state)}<br>${escapeHTML(area.reason_code||"No reason code")}</span></article>`).join("")||`<div class="empty-state">No areas registered in DIRECTORY.</div>`;
  } catch(error) {$("#plans-list").innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Plan data is unavailable.")}</div>`;}
}
const commercialMoney=(amount,currency="BRL")=>new Intl.NumberFormat("en-CA",{style:"currency",currency:String(currency||"BRL").trim()}).format(Number(amount||0)/100);
function commercialRecord(title,detail,extra=""){
 return `<article class="account-row"><span><b>${escapeHTML(title)}</b><small>${escapeHTML(detail)}</small>${extra}</span></article>`;
}
async function loadCommercial(){
 const ids=["commercial-metrics","commercial-signals","commercial-sessions","commercial-occurrences","commercial-subscriptions","commercial-plan-changes","commercial-payments","commercial-charges","commercial-policies","commercial-enforcement"];
 for(const id of ids)$("#"+id).innerHTML=`<div class="empty-loading">Loading live commercial records…</div>`;
 try{
  const data=await request("/admin/commercial");
  const pending=(data.signals||[]).filter(item=>item.review_status==="pending");
  const openCharges=(data.charges||[]).filter(item=>["draft","awaiting_payment","failed","manual_review","overdue"].includes(item.status));
  const activeRestrictions=(data.restrictions||[]).filter(item=>item.state==="active");
  $("#commercial-metrics").innerHTML=[
   ["SUBSCRIPTIONS",data.subscriptions.length,"Across ACCOUNTS A, B and C"],
   ["PLAN CHANGES",data.planChanges.length,"Requested and completed history"],
   ["ACTIVE SESSIONS",data.sessions.length,"Authenticated sessions across all account shards"],
   ["OPEN CHARGES",openCharges.length,"Including unpaid penalties"]
  ].map(([label,value,sub])=>`<article class="metric-card"><span class="metric-label">${label}</span><strong class="metric-value">${number(value)}</strong><small class="metric-sub">${sub}</small></article>`).join("");
  $("#commercial-signals").innerHTML=data.signals.length?data.signals.map(item=>`<article class="contest-card"><div class="contest-top"><b>${escapeHTML(item.username||"Account")} · SHARD ${escapeHTML(item.shardId)}</b><span class="subtle-tag">${escapeHTML(item.review_status||"UNREVIEWED")}</span></div><div class="contest-meta">${escapeHTML(item.context?.operationType||"Database write")} · ${number(item.signal_count)} related attempts · ${escapeHTML(dateTime(item.last_seen_at))}</div><details class="contest-details"><summary>Protected evidence context</summary><pre>${escapeHTML(JSON.stringify(item.context||{},null,2))}</pre></details>${item.review_status==="pending"?`<label>Review note<input class="commercial-review-note" maxlength="1000" placeholder="At least 8 characters"></label><div class="contest-actions"><button class="decision-button reject" data-commercial-review="dismissed" data-event="${escapeHTML(item.id)}" data-shard="${escapeHTML(item.shardId)}">Dismiss signal</button><button class="decision-button accept" data-commercial-review="confirmed" data-event="${escapeHTML(item.id)}" data-shard="${escapeHTML(item.shardId)}">Confirm occurrence</button></div>`:""}</article>`).join(""):`<div class="empty-state">No cross-session write signals have been recorded.</div>`;
  $("#commercial-signals").querySelectorAll("[data-commercial-review]").forEach(button=>button.addEventListener("click",async()=>{
   const card=button.closest(".contest-card"),note=card.querySelector(".commercial-review-note").value.trim();
   if(note.length<8){showNotice("A review note of at least eight characters is required.","warning");return;}
   button.disabled=true;
   try{await post("/commercial/occurrences/review",{eventId:button.dataset.event,shardId:button.dataset.shard,decision:button.dataset.commercialReview,reason:note});showNotice("Session-conflict review recorded and audited.");await loadCommercial();}
   catch(error){showNotice(error.message||"The signal could not be reviewed.","error");button.disabled=false;}
  }));
  const sessions=data.sessions||[];
  $("#commercial-sessions").innerHTML=sessions.length?sessions.map(item=>{
   const familyGuest=Boolean(item.family_owner_user_id);
   const lastSeen=item.last_seen_at?dateTime(item.last_seen_at):"No recent activity";
   return `<article class="account-row"><span><b>${escapeHTML(item.username||"Account")} · ${escapeHTML(item.account_type||"account")}</b><small>SHARD ${escapeHTML(item.shardId)} · SESSION ${escapeHTML(String(item.session_id).slice(0,8))} · ${familyGuest?"FAMILY GUEST / INDEPENDENT IDENTITY":"ACCOUNT OWNER"}</small><small>Started ${escapeHTML(dateTime(item.created_at))} · Last activity ${escapeHTML(lastSeen)} · Expires ${escapeHTML(dateTime(item.expires_at))}</small></span><span class="row-side">AUTHENTICATED</span></article>`;
  }).join(""):`<div class="empty-state">No authenticated sessions are currently active.</div>`;
  const occurrences=data.occurrences||[];
  $("#commercial-occurrences").innerHTML=occurrences.length?occurrences.map(item=>{
   const restriction=data.restrictions.find(row=>row.source_occurrence_id===item.id&&row.effective_state==="active");
   const policyReady=data.policies.some(policy=>policy.shardId===item.shardId&&policy.policy_code==="simultaneous_use_penalty"&&policy.enabled&&policy.published_at&&new Date(policy.effective_at)<=new Date());
   const penaltyAction=item.status==="penalty_pending"&&item.charge_status!=="paid"&&item.charge_status!=="manual_review"
    ?`<label>Issuance note<input class="commercial-penalty-note" maxlength="1000" placeholder="At least 8 characters"></label><button class="button-primary" data-commercial-penalty="${escapeHTML(item.id)}" data-shard="${escapeHTML(item.shardId)}" ${!policyReady||!data.stripeCheckoutAvailable?"disabled":""}>${item.charge_id?"Resume penalty checkout":"Create penalty checkout"}</button>${!policyReady?'<small>Waiting for an approved, effective penalty policy.</small>':!data.stripeCheckoutAvailable?'<small>Waiting for the server-side Stripe API key.</small>':""}`:"";
   const voidAction=item.status!=="void"?`<label>Administrative reason<input class="commercial-void-note" maxlength="1000" placeholder="At least 8 characters"></label><button class="decision-button reject" data-commercial-void="${escapeHTML(item.id)}" data-shard="${escapeHTML(item.shardId)}">Void occurrence / restore access</button>`:"";
   return `<article class="account-row"><span><b>Occurrence #${escapeHTML(item.occurrence_number)} · ${escapeHTML(item.status)}</b><small>${escapeHTML(item.username||"Account")} · SHARD ${escapeHTML(item.shardId)} · ${escapeHTML(dateTime(item.detected_at))}</small><small>${escapeHTML(item.review_note||"No review note")}</small><small>${restriction?"ACTIVE RESTRICTION · "+escapeHTML(restriction.restriction_type):data.restrictions.some(row=>row.source_occurrence_id===item.id&&row.effective_state==="expired")?"TEMPORARY RESTRICTION EXPIRED":"No active restriction"}</small>${penaltyAction}${voidAction}</span><span class="row-side">${item.charge_id?escapeHTML(item.charge_status||"Charge recorded"):"No penalty charge"}</span></article>`;
  }).join(""):`<div class="empty-state">No confirmed occurrences have been recorded.</div>`;
  $("#commercial-occurrences").querySelectorAll("[data-commercial-void]").forEach(button=>button.addEventListener("click",async()=>{
   const note=button.closest(".account-row").querySelector(".commercial-void-note")?.value.trim()||"";
   if(note.length<8){showNotice("An administrative reason of at least eight characters is required.","warning");return;}
   button.disabled=true;
   try{const result=await post("/commercial/occurrences/void",{occurrenceId:button.dataset.commercialVoid,shardId:button.dataset.shard,reason:note});showNotice(result.message||"Occurrence voided and restrictions lifted.");await loadCommercial();}
   catch(error){showNotice(error.message||"The occurrence could not be voided.","error");button.disabled=false;}
  }));
  $("#commercial-occurrences").querySelectorAll("[data-commercial-penalty]").forEach(button=>button.addEventListener("click",async()=>{
   const note=button.closest(".account-row").querySelector(".commercial-penalty-note")?.value.trim()||"";
   if(note.length<8){showNotice("A penalty issuance note of at least eight characters is required.","warning");return;}
   button.disabled=true;
   try{const result=await post("/commercial/penalties/create",{occurrenceId:button.dataset.commercialPenalty,shardId:button.dataset.shard,reason:note});if(result.checkoutUrl)window.open(result.checkoutUrl,"_blank","noopener,noreferrer");showNotice("Penalty checkout was prepared. Payment remains pending until the provider webhook confirms it.");await loadCommercial();}
   catch(error){showNotice(error.message||"Penalty checkout could not be created.","error");button.disabled=false;}
  }));
  $("#commercial-subscriptions").innerHTML=data.subscriptions.length?data.subscriptions.map(item=>commercialRecord((item.username||"Account")+" · "+item.plan_name,item.status+" · "+commercialMoney(item.price_cents,item.currency)+" · "+item.shardId+" · ends "+dateTime(item.current_period_end)+(item.next_billing_at?" · next billing "+dateTime(item.next_billing_at):""))).join(""):`<div class="empty-state">No subscription records.</div>`;
  $("#commercial-plan-changes").innerHTML=data.planChanges.length?data.planChanges.map(item=>commercialRecord((item.username||"Account")+" · "+item.requested_plan_name,item.status+" · initial "+commercialMoney(item.initial_total_amount_cents,item.fee_currency)+" · fee "+commercialMoney(item.fee_amount_cents,item.fee_currency)+" · first recurring "+dateTime(item.first_recurring_at)+" · "+item.shardId)) .join(""):`<div class="empty-state">No plan-change requests.</div>`;
  $("#commercial-payments").innerHTML=data.payments.length?data.payments.map(item=>{
   const state=({approved:"Confirmed",paid:"Confirmed",pending_review:"Pending / awaiting payment",rejected:"Rejected",refunded:"Refunded",disputed:"Disputed",expired:"Expired"})[item.status]||item.status;
   const reference=item.provider_invoice_id?"Invoice "+item.provider_invoice_id:item.provider_order_id?"Order "+item.provider_order_id:"Payment "+item.id;
   const detail=state+" · "+commercialMoney(item.amount_cents,item.currency)+" · "+item.shardId+" · "+dateTime(item.payment_confirmed_at||item.paid_at||item.created_at)+(item.due_at?" · due "+dateTime(item.due_at):"");
   const link=item.provider_receipt_url?`<a class="text-button" href="${escapeHTML(item.provider_receipt_url)}" target="_blank" rel="noopener noreferrer">${item.status==="pending_review"?"Open invoice":"Open receipt"} ↗</a>`:"";
   return commercialRecord((item.username||"Account")+" · "+reference,detail,link);
  }).join(""):`<div class="empty-state">No membership payment records.</div>`;
  $("#commercial-charges").innerHTML=data.charges.length?data.charges.map(item=>commercialRecord((item.username||"Account")+" · "+item.charge_type,item.status+" · "+commercialMoney(item.amount_cents,item.currency)+" · "+item.shardId+" · "+dateTime(item.created_at),item.checkout_url&&item.status==="awaiting_payment"?`<a class="text-button" href="${escapeHTML(item.checkout_url)}" target="_blank" rel="noopener noreferrer">Open checkout ↗</a>`:"")).join(""):`<div class="empty-state">No additional charges or penalties.</div>`;
  $("#commercial-policies").innerHTML=data.policies.length?data.policies.map(item=>commercialRecord(item.policy_code+" · "+item.version,item.shardId+" · "+(item.enabled?"Published":"Draft / disabled")+" · "+(item.policy_document_url||"No policy URL")+" · effective "+dateTime(item.effective_at))).join(""):`<div class="empty-state">No commercial policy records.</div>`;
  $("#commercial-enforcement").innerHTML=(data.enforcement||[]).map(item=>commercialRecord(item.shardId,item.config_key?(item.stage_2_gap_seconds+"s / "+item.stage_3_gap_seconds+"s / "+item.stage_4_gap_seconds+"s · "+(item.policy_document_url||"No policy URL")+" · effective "+dateTime(item.effective_at)):"No approved interval configuration")).join("");
  const form=$("#commercial-policy-form");
  form.onsubmit=async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(form).entries());const effectiveAt=new Date(values.effectiveAt);if(Number.isNaN(effectiveAt.getTime()))return showNotice("Choose a valid policy effective date.","warning");const submit=form.querySelector("button");submit.disabled=true;try{await post("/commercial/policies/publish",{...values,effectiveAt:effectiveAt.toISOString(),legalApprovalConfirmed:form.elements.legalApprovalConfirmed.checked});form.reset();showNotice("Policy publication recorded across account shards.");await loadCommercial();}catch(error){showNotice(error.message||"Policy publication failed.","error");submit.disabled=false;}};
  const enforcement=$("#commercial-enforcement-form");
  enforcement.onsubmit=async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(enforcement).entries());const effectiveAt=new Date(values.effectiveAt);if(Number.isNaN(effectiveAt.getTime()))return showNotice("Choose a valid enforcement effective date.","warning");const submit=enforcement.querySelector("button");submit.disabled=true;try{await post("/commercial/enforcement/config/publish",{stage2GapSeconds:Number(values.stage2GapSeconds),stage3GapSeconds:Number(values.stage3GapSeconds),stage4GapSeconds:Number(values.stage4GapSeconds),documentUrl:values.documentUrl,effectiveAt:effectiveAt.toISOString(),legalApprovalConfirmed:enforcement.elements.legalApprovalConfirmed.checked});enforcement.reset();showNotice("Progression intervals published across account shards.");await loadCommercial();}catch(error){showNotice(error.message||"Progression intervals could not be published.","error");submit.disabled=false;}};
  if(data.stripeCheckoutAvailable===false)showNotice("Stripe server credentials are not configured. Checkout creation remains disabled; no payments are simulated.","warning");
 }catch(error){for(const id of ids)$("#"+id).innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Commercial records are unavailable.")}</div>`;showNotice(error.message||"Commercial control could not be loaded.","error");}
}
$("#refresh-commercial")?.addEventListener("click",loadCommercial);

async function loadInfrastructure() {
  $("#infrastructure-content").innerHTML=`<div class="empty-loading">Checking all database shards…</div>`;
  try {
    overviewData=await request("/admin/overview");
    const d=overviewData.databases.directory,a=overviewData.databases.accounts;
    const cards=[
      ["DIRECTORY",d.state,"Central identity routing, shard registry, payment routing, area access and owner audit.",d.metrics.mapped_accounts+" mapped accounts",d.shards||[]],
      ...["A","B","C"].map(shard=>["ACCOUNTS "+shard,a[shard]?.state||"unavailable","Account identities, subscriptions, charges, warnings and contest records.",a[shard]?.total_users+" user records",[]])
    ];
    $("#infrastructure-content").innerHTML=cards.map(([name,state,description,value,shards])=>`<article class="status-card"><span class="eyebrow">DATABASE / ${name}</span><h3>${name}</h3><p>${escapeHTML(description)}</p><strong class="status-value">${escapeHTML(String(value??"Unavailable"))}</strong><span class="status-pill ${state==="connected"?"":"offline"}">${state==="connected"?"CONNECTED":"UNAVAILABLE"}</span>${shards.map(sh=>`<p>Shard ${escapeHTML(sh.shard_id)} · enabled ${sh.enabled} · ${number(sh.account_count)} accounts · ${number(sh.reserved_count)} reserved · limit ${sh.max_accounts??"not set"}</p>`).join("")}</article>`).join("");
  } catch(error){$("#infrastructure-content").innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Infrastructure information is unavailable.")}</div>`;}
}
$("#refresh-infrastructure").addEventListener("click",loadInfrastructure);
async function loadAudit() {
  $("#audit-list").innerHTML=`<div class="empty-loading">Loading central audit events…</div>`;
  try {
    const data=await request("/admin/audit");
    $("#audit-list").innerHTML=(data.events||[]).map(row=>`<article class="audit-row"><span><b class="event-kind">${escapeHTML(row.operation_type)}</b><small class="event-detail">${escapeHTML(row.reason)} · ${escapeHTML(row.entity_type)} · ${escapeHTML(row.entity_id||"No entity")}</small><small>${escapeHTML(row.result)} · ${escapeHTML(row.origin||"Internal")}</small></span><time>${escapeHTML(dateTime(row.created_at))}</time></article>`).join("")||`<div class="empty-state">No administrative actions have been recorded yet.</div>`;
  } catch(error){$("#audit-list").innerHTML=`<div class="empty-state">${escapeHTML(error.message||"Audit history is unavailable.")}</div>`;}
}
$("#refresh-audit").addEventListener("click",loadAudit);
function loadSecurity() {
  $("#security-content").innerHTML=`
    <article class="security-card"><span>OWNER IDENTITY</span><b>${escapeHTML(owner?.username||"Platform owner")}</b><p>One global administrator slot, linked to account shard ${escapeHTML(owner?.shardId||"unknown")}.</p></article>
    <article class="security-card"><span>MULTI-FACTOR AUTHENTICATION</span><b>Enabled / required</b><p>Owner sign-in requires the account password and a time-based authenticator code.</p></article>
    <article class="security-card"><span>SESSION POLICY</span><b>30-minute idle / 12-hour absolute</b><p>Owner session uses a dedicated secure, HttpOnly, partitioned cookie. Customer dashboard sessions are not accepted.</p></article>
    <article class="security-card"><span>ADMINISTRATOR COUNT</span><b>1 global owner slot</b><p>The DIRECTORY singleton constraint prevents a second registered owner.</p></article>`;
}
$("#refresh-contests").addEventListener("click",loadContests);
$("#signout-button").addEventListener("click",async()=>{
  try{await post("/admin/auth/logout",{});}catch{}
  owner=null;workspaceView.hidden=true;gateView.hidden=false;await refreshGate();
});
refreshGate();

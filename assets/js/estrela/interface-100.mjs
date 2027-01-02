/**
 * ESTRELA Interface 100: one visual state catalogue and one presentation arbiter.
 * Domain services own facts and permissions; this module owns only their visual communication.
 */
const ROWS = [
  ["ER-001","commercial","checkout_incomplete","error","P2","notice",0,true,true],
  ["ER-002","commercial","payment_processing","pending","P2","screen",0,false,false],
  ["ER-003","commercial","payment_declined","error","P2","notice",0,true,true],
  ["ER-004","commercial","plan_expired","restriction","P2","screen",0,false,false],
  ["ER-005","commercial","plan_unidentified","error","P2","notice",0,true,true],
  ["ER-006","commercial","plan_unavailable","restriction","P2","notice",0,true,true],
  ["ER-007","commercial","plan_change_pending","pending","P2","notice",0,false,false],
  ["ER-008","commercial","charge_unrecognized","warning","P3","notice",0,true,true],
  ["ER-009","commercial","renewal_pending","pending","P2","notice",0,false,false],
  ["ER-010","commercial","plan_incompatible","error","P2","notice",0,true,true],
  ["ER-011","penalties","fine_applied","restriction","P3","screen",0,false,false],
  ["ER-012","penalties","fine_unpaid","restriction","P3","screen",0,false,false],
  ["ER-013","penalties","fine_contestable","warning","P3","notice",0,true,true],
  ["ER-014","penalties","contestation_submitted","pending","P3","notice",0,false,false],
  ["ER-015","penalties","contestation_review","pending","P3","notice",0,false,false],
  ["ER-016","penalties","obsidian_decision_pending","pending","P3","notice",0,false,false],
  ["ER-017","penalties","appeal_approved","success","P3","notice",1800,true,true],
  ["ER-018","penalties","appeal_denied","warning","P3","notice",0,true,true],
  ["ER-019","penalties","fine_paid","success","P3","notice",1800,true,true],
  ["ER-020","penalties","administrative_review","pending","P3","notice",0,false,false],
  ["ER-021","identity","session_expired","restriction","P1","screen",0,false,false],
  ["ER-022","identity","invalid_session","error","P1","screen",0,false,false],
  ["ER-023","identity","login_processing","pending","P1","screen",0,false,false],
  ["ER-024","identity","invalid_credentials","error","P1","notice",0,true,true],
  ["ER-025","identity","account_temporarily_locked","restriction","P1","screen",0,false,false],
  ["ER-026","identity","identity_verification_required","security","P1","screen",0,false,false],
  ["ER-027","identity","unknown_device_confirmation","security","P1","screen",0,false,false],
  ["ER-028","identity","recovery_unavailable","error","P1","notice",0,true,true],
  ["ER-029","identity","conflicting_sessions","security","P1","screen",0,false,false],
  ["ER-030","identity","account_under_review","pending","P1","screen",0,false,false],
  ["ER-031","family","family_not_found","error","P2","notice",0,true,true],
  ["ER-032","family","invalid_invitation","error","P2","notice",0,true,true],
  ["ER-033","family","invitation_expired","warning","P2","notice",0,true,true],
  ["ER-034","family","invitation_revoked","warning","P2","notice",0,true,true],
  ["ER-035","family","participant_limit_reached","restriction","P2","notice",0,true,true],
  ["ER-036","family","principal_profile_protected","restriction","P1","notice",0,true,true],
  ["ER-037","family","guest_without_family","restriction","P2","screen",0,false,false],
  ["ER-038","family","family_join_processing","pending","P2","screen",0,false,false],
  ["ER-039","family","guest_conversion_unavailable","error","P2","notice",0,true,true],
  ["ER-040","family","guest_conversion_processing","pending","P2","screen",0,false,false],
  ["ER-041","data","database_unavailable","error","P0","screen",0,false,false],
  ["ER-042","data","read_failed","error","P1","notice",0,true,true],
  ["ER-043","data","write_failed","error","P1","notice",0,true,true],
  ["ER-044","data","data_conflict","warning","P1","notice",0,true,true],
  ["ER-045","data","sync_pending","pending","P2","notice",0,false,false],
  ["ER-046","data","storage_insufficient","restriction","P2","notice",0,true,true],
  ["ER-047","data","integrity_unconfirmed","security","P0","screen",0,false,false],
  ["ER-048","data","recovery_required","security","P0","screen",0,false,false],
  ["ER-049","data","backup_unavailable","warning","P2","notice",0,true,true],
  ["ER-050","data","write_interrupted","warning","P1","notice",0,true,true],
  ["ER-051","availability","system_unavailable","error","P0","screen",0,false,false],
  ["ER-052","availability","connection_lost","error","P1","notice",0,true,true],
  ["ER-053","availability","offline","warning","P1","notice",0,true,true],
  ["ER-054","availability","unstable_connection","warning","P2","notice",0,true,true],
  ["ER-055","availability","request_timeout","error","P1","notice",0,true,true],
  ["ER-056","availability","service_limited","restriction","P1","screen",0,false,false],
  ["ER-057","availability","maintenance","information","P2","screen",0,false,false],
  ["ER-058","availability","service_recovering","pending","P1","screen",0,false,false],
  ["ER-059","availability","dependency_unavailable","error","P0","screen",0,false,false],
  ["ER-060","availability","invalid_server_response","error","P1","notice",0,true,true],
  ["ER-061","navigation","page_not_found","error","P2","screen",0,true,true],
  ["ER-062","navigation","page_unavailable","error","P1","screen",0,true,true],
  ["ER-063","navigation","interface_load_failed","error","P1","screen",0,true,true],
  ["ER-064","navigation","initialization_pending","pending","P1","screen",0,false,false],
  ["ER-065","navigation","incompatible_version","restriction","P1","screen",0,false,false],
  ["ER-066","navigation","update_required","warning","P2","screen",0,true,true],
  ["ER-067","navigation","language_unavailable","warning","P3","notice",0,true,true],
  ["ER-068","navigation","theme_unavailable","warning","P3","notice",0,true,true],
  ["ER-069","navigation","navigation_processing","pending","P1","screen",0,false,false],
  ["ER-070","navigation","presentation_controller_unavailable","error","P0","screen",0,false,false],
  ["ER-071","security","request_blocked","security","P1","screen",0,false,false],
  ["ER-072","security","suspicious_activity","security","P1","screen",0,false,false],
  ["ER-073","security","attempt_limit_reached","security","P1","screen",0,false,false],
  ["ER-074","security","security_verification_unavailable","error","P1","notice",0,true,true],
  ["ER-075","security","request_integrity_invalid","security","P0","screen",0,false,false],
  ["ER-076","security","origin_not_authorized","security","P0","screen",0,false,false],
  ["ER-077","security","csrf_protection_triggered","security","P0","screen",0,false,false],
  ["ER-078","security","abuse_protection_triggered","security","P1","screen",0,false,false],
  ["ER-079","security","protected_admin_operation","security","P1","screen",0,false,false],
  ["ER-080","security","security_state_unconfirmed","security","P0","screen",0,false,false],
  ["ER-081","administration","admin_access_required","restriction","P1","screen",0,false,false],
  ["ER-082","administration","admin_session_expired","restriction","P1","screen",0,false,false],
  ["ER-083","administration","operation_awaiting_approval","pending","P3","notice",0,false,false],
  ["ER-084","administration","admin_operation_rejected","warning","P3","notice",0,true,true],
  ["ER-085","administration","operation_forwarded_to_obsidian","pending","P3","notice",0,false,false],
  ["ER-086","administration","obsidian_decision_pending","pending","P3","notice",0,false,false],
  ["ER-087","administration","obsidian_approved","success","P3","notice",1800,true,true],
  ["ER-088","administration","obsidian_denied","warning","P3","notice",0,true,true],
  ["ER-089","administration","decision_recording_failed","error","P1","notice",0,true,true],
  ["ER-090","administration","audit_required","warning","P2","notice",0,true,true],
  ["ER-091","special","resource_not_found","error","P2","notice",0,true,true],
  ["ER-092","special","resource_unavailable","warning","P2","notice",0,true,true],
  ["ER-093","special","operation_incompatible","error","P2","notice",0,true,true],
  ["ER-094","special","operation_interrupted","warning","P1","notice",0,true,true],
  ["ER-095","special","inconsistent_state","security","P0","screen",0,false,false],
  ["ER-096","special","operation_completed","success","P4","notice",1800,true,true],
  ["ER-097","special","usage_limit_reached","restriction","P2","notice",0,true,true],
  ["ER-098","special","area_capacity_restricted","restriction","P1","screen",0,false,false],
  ["ER-099","special","confirmation_required","warning","P2","screen",0,false,false],
  ["ER-100","special","general_operation_notice","information","P4","notice",3000,true,true]
];

export const ESTRELA_CATALOGUE = Object.freeze(ROWS.map(([id,group,key,kind,priority,presentation,duration,dismissible,persistent]) =>
  Object.freeze({ id, group, key, kind, priority, presentation, duration, dismissible, persistent })
));
const BY_ID = new Map(ESTRELA_CATALOGUE.map(item => [item.id,item]));
const PRIORITY = Object.freeze({ P0:0, P1:1, P2:2, P3:3, P4:4 });
const MAX_NOTICES = 3;

export function getEstrelaDefinition(id) { return BY_ID.get(String(id || "")) || null; }

export function createEstrela({ documentRef = globalThis.document, windowRef = globalThis.window } = {}) {
  if (!documentRef?.createElement || !windowRef) throw new TypeError("ESTRELA requires a document and window.");
  let sequence = 0;
  let activeScreen = null;
  const screenQueue = [];
  const notices = new Map();
  const timers = new Map();
  const operations = new Map();
  const host = documentRef.createElement("section");
  host.id = "southstabr-estrela";
  host.className = "estrela-host";
  host.setAttribute("aria-label","Southstabr notifications");
  host.setAttribute("aria-live","off");
  host.setAttribute("aria-relevant","additions text");
  (documentRef.body || documentRef.documentElement).append(host);

  function clearTimer(key) {
    const timer = timers.get(key);
    if (timer) windowRef.clearTimeout(timer);
    timers.delete(key);
  }
  function invokeScreenHook(item, hook, reason) {
    const callback = item?.external?.[hook];
    if (typeof callback !== "function") return true;
    try {
      callback(Object.freeze({
        token: item.token,
        id: item.definition.id,
        reason,
        definition: item.definition
      }));
      return true;
    } catch {
      // Presentation callbacks must never strand the priority arbiter.
      return false;
    }
  }
  function activateScreen(item, reason = "activated") {
    activeScreen = item;
    if (item.external && !invokeScreenHook(item, "onActivate", reason)) {
      // If a specialised presenter fails, fall back to ESTRELA's own blocking
      // screen so a P0 state can never disappear without a visible decision.
      item.external = null;
    }
  }
  function deactivateScreen(item, reason = "deactivated") {
    if (item?.external) invokeScreenHook(item, "onDeactivate", reason);
  }
  function promoteScreen(reason = "promoted") {
    if (activeScreen || !screenQueue.length) return;
    screenQueue.sort((a,b)=>PRIORITY[a.definition.priority]-PRIORITY[b.definition.priority] || a.createdAt-b.createdAt);
    activateScreen(screenQueue.shift(), reason);
  }
  function queueScreen(item, reason = "queued") {
    if (!activeScreen) {
      activateScreen(item, reason);
      return;
    }
    if (PRIORITY[item.definition.priority] < PRIORITY[activeScreen.definition.priority]) {
      const previous = activeScreen;
      deactivateScreen(previous, "preempted");
      screenQueue.push(previous);
      activateScreen(item, "preempted");
      return;
    }
    screenQueue.push(item);
  }
  function removeDedupeItems(dedupeKey) {
    if (!dedupeKey) return;
    for (const [key,old] of notices) {
      if (old.dedupeKey !== dedupeKey) continue;
      clearTimer(key);
      notices.delete(key);
    }
    for (let i=screenQueue.length-1;i>=0;i--) {
      if (screenQueue[i].dedupeKey === dedupeKey) screenQueue.splice(i,1);
    }
    if (activeScreen?.dedupeKey === dedupeKey) {
      const previous = activeScreen;
      deactivateScreen(previous, "deduplicated");
      activeScreen = null;
      promoteScreen("deduplicated");
    }
  }
  function render() {
    host.replaceChildren();
    if (activeScreen && !activeScreen.external) {
      const card = documentRef.createElement("div");
      card.className = "estrela-screen estrela-screen--" + activeScreen.definition.kind + " estrela-group--" + activeScreen.definition.group;
      card.setAttribute("role",activeScreen.definition.kind === "security" || activeScreen.definition.kind === "error" ? "alert" : "status");
      card.setAttribute("aria-live",activeScreen.definition.kind === "error" || activeScreen.definition.kind === "security" ? "assertive" : "polite");
      const mark = documentRef.createElement("span");
      mark.className = "estrela-mark";
      mark.setAttribute("aria-hidden","true");
      mark.textContent = activeScreen.definition.kind === "pending" ? "…" : activeScreen.definition.kind === "success" ? "✓" : "!";
      const title = documentRef.createElement("strong");
      title.textContent = activeScreen.title || activeScreen.definition.key.replaceAll("_"," ");
      const message = documentRef.createElement("p");
      message.textContent = activeScreen.message || "";
      card.append(mark,title,message);
      host.append(card);
    }
    const list = documentRef.createElement("div");
    list.className = "estrela-notices";
    list.setAttribute("aria-label","Notificações");
    for (const item of [...notices.values()].sort((a,b) => PRIORITY[a.definition.priority]-PRIORITY[b.definition.priority] || a.createdAt-b.createdAt).slice(0,MAX_NOTICES)) {
      const card = documentRef.createElement("article");
      card.className = "estrela-notice estrela-notice--" + item.definition.kind + " estrela-group--" + item.definition.group;
      card.setAttribute("role",item.definition.kind === "error" || item.definition.kind === "security" ? "alert" : "status");
      const copy = documentRef.createElement("div");
      const title = documentRef.createElement("strong");
      title.textContent = item.title || item.definition.key.replaceAll("_"," ");
      const message = documentRef.createElement("p");
      message.textContent = item.message || "";
      copy.append(title,message);
      card.append(copy);
      if (item.definition.dismissible) {
        const close = documentRef.createElement("button");
        close.type = "button";
        close.className = "estrela-dismiss";
        close.setAttribute("aria-label","Dismiss notification");
        close.textContent = "×";
        close.addEventListener("click",() => dismiss(item.token));
        card.append(close);
      }
      list.append(card);
    }
    if (list.childNodes.length) host.append(list);
  }
  function removeNotice(token) {
    if (!notices.has(token)) return false;
    clearTimer(token);
    notices.delete(token);
    render();
    return true;
  }
  function dismiss(token) {
    const item = notices.get(token);
    if (!item || !item.definition.dismissible) return false;
    return removeNotice(token);
  }
  function scheduleExpiry(item) {
    clearTimer(item.token);
    const duration = Number.isFinite(item.duration) ? Math.max(0,item.duration) : 0;
    if (!duration) return;
    timers.set(item.token,windowRef.setTimeout(() => {
      timers.delete(item.token);
      if (notices.delete(item.token)) render();
    },duration));
  }
  function notify(id, options = {}) {
    const baseDefinition = getEstrelaDefinition(id);
    if (!baseDefinition) throw new TypeError("Unknown ESTRELA Interface 100 identifier: " + id);
    const allowedKinds = new Set(["error","success","pending","restriction","security","warning","information"]);
    const definition = id === "ER-100"
      ? { ...baseDefinition,
          kind: allowedKinds.has(options.kind) ? options.kind : baseDefinition.kind,
          priority: Object.hasOwn(PRIORITY,options.priority) ? options.priority : baseDefinition.priority
        }
      : baseDefinition;
    const token = String(++sequence);
    const item = { token,definition,title:options.title || "",message:options.message || "",createdAt:Date.now(),dedupeKey:options.dedupeKey || "",duration:Number.isFinite(options.duration) ? Math.max(0,options.duration) : definition.duration };
    if (item.dedupeKey) removeDedupeItems(item.dedupeKey);
    if (definition.presentation === "screen") {
      queueScreen(item);
    } else {
      notices.set(token,item);
      while (notices.size > MAX_NOTICES) {
        const removable = [...notices.values()].filter(value => value.definition.dismissible && value.token !== token).sort((a,b)=>PRIORITY[b.definition.priority]-PRIORITY[a.definition.priority])[0];
        if (!removable) break;
        removeNotice(removable.token);
      }
      scheduleExpiry(item);
    }
    render();
    return token;
  }
  function claimExternalScreen(id, options = {}) {
    const definition = getEstrelaDefinition(id);
    if (!definition || definition.presentation !== "screen") {
      throw new TypeError("External ESTRELA screens require a known screen identifier: " + id);
    }
    const dedupeKey = String(options.dedupeKey || "");
    if (dedupeKey) {
      const existing = activeScreen?.dedupeKey === dedupeKey
        ? activeScreen
        : screenQueue.find(item => item.dedupeKey === dedupeKey);
      if (existing?.definition.id === definition.id) return existing.token;
      if (existing) {
        if (activeScreen === existing) {
          deactivateScreen(existing, "deduplicated");
          activeScreen = null;
        } else {
          const index = screenQueue.indexOf(existing);
          if (index >= 0) screenQueue.splice(index,1);
        }
      }
      removeDedupeItems(dedupeKey);
      if (!activeScreen) promoteScreen("deduplicated");
    }
    const item = {
      token: String(++sequence),
      definition,
      title: options.title || "",
      message: options.message || "",
      createdAt: Date.now(),
      dedupeKey,
      external: {
        onActivate: typeof options.onActivate === "function" ? options.onActivate : null,
        onDeactivate: typeof options.onDeactivate === "function" ? options.onDeactivate : null
      }
    };
    queueScreen(item, "claimed");
    render();
    return item.token;
  }
  function clearScreen(token) {
    if (token && activeScreen?.token !== token) {
      const index = screenQueue.findIndex(item=>item.token===token);
      if (index >= 0) {
        screenQueue.splice(index,1);
        render();
        return true;
      }
      return removeNotice(token);
    }
    if (!activeScreen && !token) return false;
    if (activeScreen) deactivateScreen(activeScreen, "cleared");
    activeScreen = null;
    promoteScreen("promoted");
    render();
    return true;
  }
  function begin(id, options = {}) {
    const operationKey = String(options.operation || "default");
    const previous = operations.get(operationKey);
    if (previous) clearScreen(previous);
    const token = notify(id,{...options,dedupeKey:options.dedupeKey || "operation:" + operationKey});
    operations.set(operationKey,token);
    const target = options.target;
    if (target?.setAttribute) target.setAttribute("aria-busy","true");
    let settled = false;
    const isCurrent = () => operations.get(operationKey) === token;
    const release = () => {
      if (target?.isConnected) target.removeAttribute("aria-busy");
      if (isCurrent()) operations.delete(operationKey);
    };
    return {
      token,
      fail(nextId, message, title) {
        if (settled || !isCurrent()) return false;
        settled = true;
        release();
        clearScreen(token);
        return notify(nextId,{message,title});
      },
      async succeed(nextId, message, title, delay) {
        if (settled || !isCurrent()) return false;
        settled = true;
        release();
        clearScreen(token);
        const successToken = notify(nextId,{message,title});
        const definition = getEstrelaDefinition(nextId);
        const wait = Number.isFinite(delay) ? Math.max(0,delay) : definition?.duration || 0;
        if (wait) await new Promise(resolve => windowRef.setTimeout(resolve,wait));
        removeNotice(successToken);
        return true;
      },
      cancel() {
        if (settled || !isCurrent()) return false;
        settled = true;
        release();
        return clearScreen(token);
      }
    };
  }
  function destroy() {
    for (const key of timers.keys()) clearTimer(key);
    notices.clear();
    screenQueue.splice(0);
    operations.clear();
    if (activeScreen) deactivateScreen(activeScreen, "destroyed");
    activeScreen = null;
    host.remove();
  }
  function notifyMessage(message, kind = "information", options = {}) {
    const safeKind = ["error","success","pending","restriction","security","warning","information"].includes(kind) ? kind : "information";
    const priority = options.priority || (safeKind === "error" || safeKind === "security" ? "P1" : safeKind === "warning" || safeKind === "restriction" ? "P2" : "P4");
    return notify("ER-100",{...options,message:String(message ?? ""),kind:safeKind,priority});
  }
  function setInline(target, message, kind = "information", stateId = "ER-100") {
    if (!target?.setAttribute) return false;
    if (!getEstrelaDefinition(stateId)) throw new TypeError("Unknown ESTRELA inline state identifier: " + stateId);
    const value = String(message ?? "");
    target.textContent = value;
    if (value) {
      target.dataset.kind = kind;
      target.dataset.estrelaState = stateId;
      target.setAttribute("role",kind === "error" || kind === "security" ? "alert" : "status");
      target.setAttribute("aria-live",kind === "error" || kind === "security" ? "assertive" : "polite");
    } else {
      delete target.dataset.kind;
      delete target.dataset.estrelaState;
      target.setAttribute("role","status");
      target.setAttribute("aria-live","polite");
    }
    return true;
  }
  function renderCapacityIndicator(target, {area = "Area",state = "normal",label = ""} = {}) {
    if (!target?.append || !target?.ownerDocument) throw new TypeError("Capacity indicator requires a DOM target.");
    const states = ["normal","regulated","blocked"];
    const selected = states.includes(state) ? state : "blocked";
    const names = {normal:"Normal",regulated:"Operations regulated",blocked:"Temporarily unavailable"};
    const root = target.ownerDocument.createElement("span");
    root.className = "estrela-capacity estrela-capacity--" + selected;
    root.setAttribute("role","status");
    root.setAttribute("aria-label",label || area + ": " + names[selected]);
    root.dataset.area = area;
    const strokes = target.ownerDocument.createElement("span");
    strokes.className = "estrela-capacity__strokes";
    strokes.setAttribute("aria-hidden","true");
    for (const level of states) {
      const stroke = target.ownerDocument.createElement("i");
      stroke.className = "estrela-capacity__stroke" + (level === selected ? " is-active" : "");
      stroke.dataset.level = level;
      strokes.append(stroke);
    }
    root.append(strokes);
    const text = target.ownerDocument.createElement("span");
    text.className = "estrela-capacity__label";
    text.textContent = label || area + ": " + names[selected];
    root.append(text);
    const existing = [...(target.children || [])].find(child=>child.dataset?.estrelaCapacityArea===area);
    if (existing) existing.remove();
    root.dataset.estrelaCapacityArea = area;
    target.append(root);
    return Object.freeze({element:root,update(nextState,nextLabel) {
      const next = states.includes(nextState) ? nextState : "blocked";
      root.className = "estrela-capacity estrela-capacity--" + next;
      root.setAttribute("aria-label",nextLabel || area + ": " + names[next]);
      text.textContent = nextLabel || area + ": " + names[next];
      for (const stroke of strokes.children) stroke.classList.toggle("is-active",stroke.dataset.level===next);
    },destroy(){root.remove();}});
  }
  return Object.freeze({ notify, notifyMessage, setInline, begin, dismiss, clearScreen, claimExternalScreen, renderCapacityIndicator, destroy, getState:()=>({activeScreen:activeScreen?.definition.id || null,activeScreenToken:activeScreen?.token || null,activeScreenExternal:Boolean(activeScreen?.external),queuedScreens:screenQueue.map(item=>item.definition.id),notices:[...notices.values()].map(item=>item.definition.id),visibleNotices:[...notices.values()].sort((a,b)=>PRIORITY[a.definition.priority]-PRIORITY[b.definition.priority]||a.createdAt-b.createdAt).slice(0,MAX_NOTICES).map(item=>item.definition.id),maximumVisible:MAX_NOTICES}) });
}

let sharedInstance = null;
export function getEstrela(options = {}) {
  const windowRef = options.windowRef || globalThis.window;
  if (windowRef?.SouthstabrEstrela) return windowRef.SouthstabrEstrela;
  if (sharedInstance) return sharedInstance;
  sharedInstance = createEstrela(options);
  if (windowRef) windowRef.SouthstabrEstrela = sharedInstance;
  return sharedInstance;
}

import { getOrCreateBrowserDeviceId } from "./device-id.mjs";
import { showAvailabilityGate, clearAvailabilityGate } from "./availability-gate.js?v=availability-gate-r23";
export const CORE_API_BASE = "https://southstabr-core-ingress.southstabr-api.workers.dev";
export class CoreRequestError extends Error {
  constructor(message,status,code,data={}) {
    super(message);
    this.name="CoreRequestError";
    this.status=status;
    this.code=code;
    this.data=data&&typeof data==="object"?data:{};
  }
}
const ME_SNAPSHOT_TTL_MS = 5000;
let meSnapshot = null;
let meSnapshotAt = 0;
let meSnapshotPromise = null;

function browserDeviceId() {
  return getOrCreateBrowserDeviceId();
}
function clearMeSnapshot() {
  meSnapshot = null;
  meSnapshotAt = 0;
  meSnapshotPromise = null;
}
function copyJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}
function isMeSnapshotRequest(path,method) {
  return method === "GET" && String(path).split("?")[0] === "/auth/me";
}
function publishRequestSignal(type) {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(type));
    }
  } catch {}
}

function publishSessionChange() {
  try { window.localStorage.setItem("southstar.auth-event.v1",JSON.stringify({at:Date.now()})); } catch {}
  try {
    if(typeof BroadcastChannel==="function"){
      const channel=new BroadcastChannel("southstar-auth");
      channel.postMessage({type:"session-changed"});
      channel.close();
    }
  } catch {}
  try { window.dispatchEvent(new CustomEvent("southstar:auth-change")); } catch {}
}

export async function coreRequest(path, options = {}) {
  const method=String(options.method||"GET").toUpperCase();
  const snapshotRequest=isMeSnapshotRequest(path,method);
  if(snapshotRequest&&meSnapshot&&Date.now()-meSnapshotAt<ME_SNAPSHOT_TTL_MS)return copyJson(meSnapshot);
  if(snapshotRequest&&meSnapshotPromise)return copyJson(await meSnapshotPromise);

  const execute=async()=>{
    // Preserve request age so delayed failures cannot resurrect an older outage.
    const requestStartedAt=Date.now();
    const controller=new AbortController();
    let timedOut=false;
    const timer=setTimeout(()=>{
      timedOut=true;
      controller.abort();
    },25000);
    publishRequestSignal("southstar:request-pending");
    try {
      let response;
      try {
        const headers=new Headers(options.headers||{});
        // Core JSON endpoints require an explicit media type on POST bodies.
        if(method==="POST"&&typeof options.body==="string"&&!headers.has("Content-Type")){
          headers.set("Content-Type","application/json; charset=utf-8");
        }
        if(method==="POST"){
          const identifier=browserDeviceId();
          if(identifier)headers.set("X-Device-ID",identifier);
        }
        response = await fetch(CORE_API_BASE + path, {
          credentials: "include",
          cache: "no-store",
          ...options,
          headers,
          signal:options.signal||controller.signal
        });
      } catch(error) {
        if(timedOut){
          throw new CoreRequestError(
            "Southstabr Core did not respond within 25 seconds. Check your connection and retry; the sign-in was not confirmed.",
            0,
            "request_timeout"
          );
        }
        if(error?.name==="AbortError"){
          throw new CoreRequestError("The request was cancelled before Southstabr Core confirmed it. Retry the request.",0,"request_aborted");
        }
        if(error instanceof TypeError){
          throw new CoreRequestError("Southstabr Core could not be reached. Check your internet connection and retry.",0,"network_unavailable");
        }
        throw error;
      }

      let data = {};
      try { data = await response.json(); } catch {}
      if (!response.ok) {
        const code=data.error||data.reason||"hub_request_failed";
        const capacityCodes = new Set(["AUTHORIZATION_UNAVAILABLE","DECISION_TIMEOUT","COORDINATOR_TIMEOUT","COORDINATOR_UNAVAILABLE","GLOBAL_CAPACITY_LIMIT","SERVICE_CAPACITY_LIMIT","SERVICE_RATE_LIMIT","QUEUE_FULL","QUEUE_WAIT_EXPIRED","P0_RATE_LIMIT","P1_RATE_LIMIT","central_gateway_unavailable","database_unavailable","database_connection_unavailable","neon_unavailable","provider_unavailable","service_capacity_limited","resource_capacity_limited","routing_unavailable","authorization_unavailable","decision_timeout","coordinator_timeout","coordinator_unavailable","provider_operation_result_missing","capacity_policy_unconfigured","global_capacity_limit","service_capacity_limit","service_rate_limit","queue_full","queue_wait_expired"]);
        if (response.headers?.get("x-southstabr-availability") === "unavailable" || data.availability?.status === "unavailable" || capacityCodes.has(code)) showAvailabilityGate({code,availability:data.availability||null,status:response.status,requestStartedAt});
        const genericServerFailure=response.status>=500&&(!data.message||/could not complete this request/i.test(data.message));
        const message=genericServerFailure
          ? "Southstabr Core returned a temporary service error (HTTP "+response.status+", "+code+"). Your sign-in was not confirmed; retry after the service recovers."
          : data.message || "Southstabr Core could not complete the request.";
        throw new CoreRequestError(message,response.status,code,data);
      }
      if(snapshotRequest){
        meSnapshot=copyJson(data);
        meSnapshotAt=Date.now();
      }
      if(method!=="GET")clearMeSnapshot();
      if(method==="POST"&&["/auth/login","/auth/logout","/admin/auth/login","/admin/auth/logout"].includes(path))publishSessionChange();

      const pathname=String(path).split("?")[0];
      const directAuthenticationEvidence=pathname==="/auth/me"||
        pathname==="/access/check"||pathname==="/finance/token";
      const approvedObsidianOperation=response.headers?.get("x-obsidian-decision")==="APPROVED";
      if(directAuthenticationEvidence||approvedObsidianOperation){
        clearAvailabilityGate();
        publishRequestSignal("southstar:auth-verified");
      }
      return data;
    } finally {
      clearTimeout(timer);
      publishRequestSignal("southstar:request-settled");
    }
  };
  if(!snapshotRequest)return execute();
  meSnapshotPromise=execute();
  try{return copyJson(await meSnapshotPromise);}
  finally{meSnapshotPromise=null;}
}

export function clearCoreIdentitySnapshot() {
  clearMeSnapshot();
}

if(typeof window!=="undefined"){
  window.SouthstabrCoreAPI=Object.freeze({
    request:coreRequest,
    clearIdentitySnapshot:clearCoreIdentitySnapshot,
    baseUrl:CORE_API_BASE
  });
}

// Temporary compatibility alias. Remove only after every deployed client has migrated.
if(typeof window!=="undefined")window.SouthstarHubAPI=window.SouthstabrCoreAPI;

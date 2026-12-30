export const CORE_API_BASE = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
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

const DEVICE_ID_STORAGE_KEY = "southstabr.device-id";

function browserDeviceId() {
  try {
    const storage=window.localStorage;
    let identifier=storage.getItem(DEVICE_ID_STORAGE_KEY)||"";
    if(!/^[a-f0-9]{64}$/.test(identifier)){
      const bytes=new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      identifier=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");
      storage.setItem(DEVICE_ID_STORAGE_KEY,identifier);
    }
    return identifier;
  } catch {
    return "";
  }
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
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5000);
    let response;
    try{
      const headers=new Headers(options.headers||{});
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
    }finally{clearTimeout(timer);}
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      throw new CoreRequestError(
        data.message || "Southstabr Core could not complete the request.",
        response.status,
        data.error || "hub_request_failed",
        data
      );
    }
    if(snapshotRequest){
      meSnapshot=copyJson(data);
      meSnapshotAt=Date.now();
    }
    if(method!=="GET")clearMeSnapshot();
    if(method==="POST"&&(path==="/auth/login"||path==="/auth/logout"))publishSessionChange();
    return data;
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

export const HUB_API_BASE = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
export class HubRequestError extends Error {
  constructor(message,status,code) {
    super(message);
    this.name="HubRequestError";
    this.status=status;
    this.code=code;
  }
}
const ME_SNAPSHOT_TTL_MS = 5000;
let meSnapshot = null;
let meSnapshotAt = 0;
let meSnapshotPromise = null;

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

export async function hubRequest(path, options = {}) {
  const method=String(options.method||"GET").toUpperCase();
  const snapshotRequest=isMeSnapshotRequest(path,method);
  if(snapshotRequest&&meSnapshot&&Date.now()-meSnapshotAt<ME_SNAPSHOT_TTL_MS)return copyJson(meSnapshot);
  if(snapshotRequest&&meSnapshotPromise)return copyJson(await meSnapshotPromise);

  const execute=async()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5000);
    let response;
    try{
      response = await fetch(HUB_API_BASE + path, {
        credentials: "include",
        cache: "no-store",
        ...options,
        signal:options.signal||controller.signal
      });
    }finally{clearTimeout(timer);}
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      throw new HubRequestError(
        data.message || "SOUTHSTAR HUB could not complete the request.",
        response.status,
        data.error || "hub_request_failed"
      );
    }
    if(snapshotRequest){
      meSnapshot=copyJson(data);
      meSnapshotAt=Date.now();
    }
    if(method!=="GET"||path.startsWith("/preferences/"))clearMeSnapshot();
    if(method==="POST"&&["/auth/login","/auth/logout"].includes(path)){
      try { window.localStorage.setItem("southstar.auth-event.v1",JSON.stringify({type:path==="/auth/logout"?"signed-out":"signed-in",at:Date.now()})); } catch {}
      window.dispatchEvent(new CustomEvent("southstar:auth-change", { detail: { path } }));
    }
    return data;
  };
  if(!snapshotRequest)return execute();
  meSnapshotPromise=execute();
  try{return copyJson(await meSnapshotPromise);}
  finally{meSnapshotPromise=null;}
}

export function clearHubIdentitySnapshot() {
  clearMeSnapshot();
}

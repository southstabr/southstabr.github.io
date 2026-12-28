export const HUB_API_BASE = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";

export class HubRequestError extends Error {
  constructor(message,{code="request_failed",status=0}={}) {
    super(message);
    this.name="HubRequestError";
    this.code=code;
    this.status=status;
  }
}

function publishSessionChange() {
  const event={type:"session-changed",timestamp:Date.now()};
  try {
    localStorage.setItem("southstar.auth-event.v1",String(event.timestamp)+":"+Math.random());
  } catch {}
  try {
    if(typeof BroadcastChannel==="function") {
      const channel=new BroadcastChannel("southstar-auth");
      channel.postMessage(event);
      channel.close();
    }
  } catch {}
  try { window.dispatchEvent(new CustomEvent("southstar:auth-change",{detail:event})); } catch {}
}

export async function hubRequest(path,options={}) {
  const headers=new Headers(options.headers||{});
  if(options.body!==undefined)headers.set("Content-Type","application/json");
  let response;
  try {
    response=await fetch(HUB_API_BASE+path,{
      ...options,headers,mode:"cors",cache:"no-store",credentials:"include"
    });
  } catch {
    throw new HubRequestError("The SOUTHSTAR HUB could not be reached. Check your connection and try again.",{code:"hub_unavailable"});
  }
  let data={};
  try { data=await response.json(); }
  catch {
    throw new HubRequestError("The HUB returned an unreadable response.",{code:"invalid_response",status:response.status});
  }
  if(!response.ok) {
    throw new HubRequestError(data.message||"The request could not be completed.",{
      code:data.error||"request_failed",status:response.status
    });
  }
  if(options.method?.toUpperCase()==="POST"&&(path==="/auth/login"||path==="/auth/logout")) {
    publishSessionChange();
  }
  return data;
}

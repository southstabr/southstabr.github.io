import test from "node:test";
import assert from "node:assert/strict";
import {
  coreRequest,clearCoreIdentitySnapshot,CORE_API_BASE,CoreRequestError
} from "../assets/js/shared/core-api.js?v=southstabr-core-api-v11";
import {
  hubRequest,clearHubIdentitySnapshot,HUB_API_BASE,HubRequestError
} from "../assets/js/shared/hub-api.js";

const originalFetch=globalThis.fetch;

test("Southstabr Core API exposes the canonical base URL and typed request errors",()=>{
  assert.equal(CORE_API_BASE,"https://southstabr-core-ingress.southstabr-api.workers.dev");
  assert.equal(HUB_API_BASE,CORE_API_BASE);
  const error=new CoreRequestError("unauthorized",401,"unauthorized");
  assert.equal(error.name,"CoreRequestError");
  assert.equal(error.status,401);
  assert.equal(error.code,"unauthorized");
});

test("the legacy API module remains a non-breaking alias during migration",()=>{
  assert.equal(hubRequest,coreRequest);
  assert.equal(HubRequestError,CoreRequestError);
  assert.equal(clearHubIdentitySnapshot,clearCoreIdentitySnapshot);
});

test("JSON POST requests carry an application/json Content-Type header",async()=>{
  clearCoreIdentitySnapshot();
  let captured=null;
  globalThis.fetch=async(_url,options)=>{
    captured=options;
    return new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}});
  };
  try{
    const result=await coreRequest("/checkout/create",{
      method:"POST",
      body:JSON.stringify({username:"probe",password:"not-a-real-account"})
    });
    assert.deepEqual(result,{ok:true});
    assert.equal(captured.method,"POST");
    assert.ok((captured.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"));
  }finally{
    globalThis.fetch=originalFetch;
    clearCoreIdentitySnapshot();
  }
});


const profile=id=>({user:{id,username:"member",role:"member"}});

test("concurrent dashboard and account identity requests share one Core identity request",async()=>{
  clearCoreIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;await new Promise(resolve=>setTimeout(resolve,10));return new Response(JSON.stringify(profile("user-a")),{status:200});};
  try{
    const [dashboard,account,anotherAccountView]=await Promise.all([
      coreRequest("/auth/me"),coreRequest("/auth/me"),coreRequest("/auth/me")
    ]);
    assert.equal(calls,1);
    assert.equal(dashboard.user.id,"user-a");
    assert.equal(account.user.id,"user-a");
    assert.equal(anotherAccountView.user.id,"user-a");
    assert.equal("preferredLanguage" in dashboard.user,false);
    assert.equal("preferredTheme" in dashboard.user,false);
  }finally{globalThis.fetch=originalFetch;clearCoreIdentitySnapshot();}
});

test("the short in-memory identity snapshot is invalidated after an authenticated session mutation",async()=>{
  clearCoreIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async(_url,options)=>{
    calls+=1;
    if(options.method==="POST")return new Response(JSON.stringify({ok:true}),{status:200});
    return new Response(JSON.stringify(profile(calls===1?"user-a":"user-b")),{status:200});
  };
  try{
    assert.equal((await coreRequest("/auth/me")).user.id,"user-a");
    assert.equal((await coreRequest("/auth/me")).user.id,"user-a");
    assert.equal(calls,1);
    await coreRequest("/auth/logout",{method:"POST"});
    assert.equal((await coreRequest("/auth/me")).user.id,"user-b");
    assert.equal(calls,3);
  }finally{globalThis.fetch=originalFetch;clearCoreIdentitySnapshot();}
});

test("failed identity responses are never cached",async()=>{
  clearCoreIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;return new Response(JSON.stringify({message:"expired"}),{status:401});};
  try{
    await assert.rejects(()=>coreRequest("/auth/me"),error=>error instanceof CoreRequestError&&error.status===401);
    await assert.rejects(()=>coreRequest("/auth/me"),error=>error.status===401);
    assert.equal(calls,2);
  }finally{globalThis.fetch=originalFetch;clearCoreIdentitySnapshot();}
});

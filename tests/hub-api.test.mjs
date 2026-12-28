import test from "node:test";
import assert from "node:assert/strict";
import {
  coreRequest,clearCoreIdentitySnapshot,CORE_API_BASE,CoreRequestError
} from "../assets/js/shared/core-api.js?v=southstabr-core-api-v2";
import {
  hubRequest,clearHubIdentitySnapshot,HUB_API_BASE,HubRequestError
} from "../assets/js/shared/hub-api.js";

const originalFetch=globalThis.fetch;

test("Southstabr Core API exposes the canonical base URL and typed request errors",()=>{
  assert.match(CORE_API_BASE,/\.neon\.tech$/);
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

const profile=(id,language="en-CA")=>({user:{id,preferredLanguage:language,preferredTheme:"dark"}});

test("concurrent dashboard and preference bootstrap calls share one Core identity request",async()=>{
  clearCoreIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;await new Promise(resolve=>setTimeout(resolve,10));return new Response(JSON.stringify(profile("user-a")),{status:200});};
  try{
    const [dashboard,language,theme]=await Promise.all([
      coreRequest("/auth/me"),coreRequest("/auth/me"),coreRequest("/auth/me")
    ]);
    assert.equal(calls,1);
    assert.equal(dashboard.user.id,"user-a");
    assert.equal(language.user.preferredLanguage,"en-CA");
    assert.equal(theme.user.preferredTheme,"dark");
  }finally{globalThis.fetch=originalFetch;clearCoreIdentitySnapshot();}
});

test("the short in-memory identity snapshot is invalidated after preference writes",async()=>{
  clearCoreIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async(_url,options)=>{
    calls+=1;
    if(options.method==="PUT")return new Response(JSON.stringify({userId:"user-a"}),{status:200});
    return new Response(JSON.stringify(profile("user-a",calls===1?"en-CA":"pt-BR")),{status:200});
  };
  try{
    assert.equal((await coreRequest("/auth/me")).user.preferredLanguage,"en-CA");
    assert.equal((await coreRequest("/auth/me")).user.preferredLanguage,"en-CA");
    assert.equal(calls,1);
    await coreRequest("/preferences/language",{method:"PUT",body:"{}"});
    assert.equal((await coreRequest("/auth/me")).user.preferredLanguage,"pt-BR");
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

import test from "node:test";
import assert from "node:assert/strict";
import {hubRequest,clearHubIdentitySnapshot,HUB_API_BASE,HubRequestError} from "../assets/js/shared/hub-api.js";

const originalFetch=globalThis.fetch;

test("shared HUB API preserves the public base URL and typed request errors",()=>{
  assert.match(HUB_API_BASE,/\.neon\.tech$/);
  const error=new HubRequestError("unauthorized",401,"unauthorized");
  assert.equal(error.name,"HubRequestError");
  assert.equal(error.status,401);
  assert.equal(error.code,"unauthorized");
});
const profile=(id,language="en-CA")=>({user:{id,preferredLanguage:language,preferredTheme:"dark"}});

test("concurrent dashboard and preference bootstrap calls share one HUB identity request",async()=>{
  clearHubIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;await new Promise(resolve=>setTimeout(resolve,10));return new Response(JSON.stringify(profile("user-a")),{status:200});};
  try{
    const [dashboard,language,theme]=await Promise.all([
      hubRequest("/auth/me"),hubRequest("/auth/me"),hubRequest("/auth/me")
    ]);
    assert.equal(calls,1);
    assert.equal(dashboard.user.id,"user-a");
    assert.equal(language.user.preferredLanguage,"en-CA");
    assert.equal(theme.user.preferredTheme,"dark");
  }finally{globalThis.fetch=originalFetch;clearHubIdentitySnapshot();}
});

test("the short in-memory identity snapshot is invalidated after preference writes",async()=>{
  clearHubIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async(_url,options)=>{
    calls+=1;
    if(options.method==="PUT")return new Response(JSON.stringify({userId:"user-a"}),{status:200});
    return new Response(JSON.stringify(profile("user-a",calls===1?"en-CA":"pt-BR")),{status:200});
  };
  try{
    assert.equal((await hubRequest("/auth/me")).user.preferredLanguage,"en-CA");
    assert.equal((await hubRequest("/auth/me")).user.preferredLanguage,"en-CA");
    assert.equal(calls,1);
    await hubRequest("/preferences/language",{method:"PUT",body:"{}"});
    assert.equal((await hubRequest("/auth/me")).user.preferredLanguage,"pt-BR");
    assert.equal(calls,3);
  }finally{globalThis.fetch=originalFetch;clearHubIdentitySnapshot();}
});

test("failed identity responses are never cached",async()=>{
  clearHubIdentitySnapshot();
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;return new Response(JSON.stringify({message:"expired"}),{status:401});};
  try{
    await assert.rejects(()=>hubRequest("/auth/me"),error=>error instanceof HubRequestError&&error.status===401);
    await assert.rejects(()=>hubRequest("/auth/me"),error=>error.status===401);
    assert.equal(calls,2);
  }finally{globalThis.fetch=originalFetch;clearHubIdentitySnapshot();}
});

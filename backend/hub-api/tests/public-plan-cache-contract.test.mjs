import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");

test("public plan catalogue uses a bounded in-memory cache and coalesces concurrent reads",()=>{
  assert.match(api,/PUBLIC_PLANS_CACHE_TTL_MS = 60_000/);
  assert.match(api,/if\(publicPlansCache&&now-publicPlansCacheAt<PUBLIC_PLANS_CACHE_TTL_MS\)/);
  assert.match(api,/if\(!publicPlansPromise\)/);
  assert.match(api,/publicPlansPromise=pool\.query\(/);
  assert.match(api,/publicPlansCache=rows/);
  assert.match(api,/path==="\/plans"/);
});

test("plan caching is limited to public catalogue reads; checkout still validates current purchasability",async()=>{
  const registration=await readFile(new URL("../modules/registration-flow.mjs",import.meta.url),"utf8");
  const renewal=await readFile(new URL("../modules/renewal-flow.mjs",import.meta.url),"utf8");
  assert.match(api,/async function plans\(origin\)/);
  assert.match(api,/createCheckout = createRegistrationHandler/);
  assert.ok(api.includes("const createLegacyRenewalCheckout = createRenewalHandler"));
  const dynamicRenewal=api.indexOf("const createRenewalCheckout = STRIPE_SECRET_KEY");
  const newCheckout=api.indexOf("commercialHandlers.createPlanCheckout",dynamicRenewal);
  const legacyFallback=api.indexOf("createLegacyRenewalCheckout",newCheckout);
  assert.ok(dynamicRenewal>=0 && newCheckout>dynamicRenewal && legacyFallback>newCheckout);
  assert.ok(api.includes('path==="/subscriptions/renew"') && api.includes("createRenewalCheckout(req,origin)"));
  assert.match(registration,/plan\.is_purchasable !== true/);
  assert.match(renewal,/plan\.is_purchasable !== true/);
});

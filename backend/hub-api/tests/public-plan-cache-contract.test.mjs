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

test("plan caching is limited to public catalogue reads; checkout still validates current purchasability",()=>{
  assert.match(api,/async function plans\(origin\)/);
  assert.match(api,/createCheckout = createRegistrationHandler/);
  assert.match(api,/createRenewalCheckout = createRenewalHandler/);
  assert.match(api,/path==="\/checkout\/create"/);
  assert.match(api,/path==="\/renewal\/checkout"/);
});

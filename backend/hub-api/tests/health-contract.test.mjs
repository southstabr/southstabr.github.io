import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const shared=await readFile(new URL("../../../assets/js/shared/core-api.js",import.meta.url),"utf8");
test("health checks ACCOUNTS A, B, C and DIRECTORY independently",()=>{
 for(const shard of ["A","B","C"])assert.match(api,new RegExp("accountPools\\."+shard+"\\.query\\("));
 assert.match(api,/to_regprocedure\('public\.subscription_has_valid_entitlement\(uuid\)'\)/);
 assert.match(api,/directoryPool\.query\("SELECT current_database\(\) AS database_name/);
 assert.match(api,/activeShards===3/);
 assert.match(api,/accountsA,accountsB,accountsC,directory/);
 assert.match(api,/accountsA\.profileIdentityReady===true/);
 assert.match(api,/accountsB\.profileIdentityReady===true/);
 assert.match(api,/accountsC\.profileIdentityReady===true/);
 for(const shard of ["accountsA","accountsB","accountsC"]){
  assert.match(api,new RegExp(shard+"\\.planAreaAccessReady===true"));
  assert.match(api,new RegExp(shard+"\\.socialEntitlementsReady===true"));
  assert.match(api,new RegExp(shard+"\\.stripePlanCatalogueReady===true"));
 }
 assert.match(api,/directory\.friendRelationshipsReady===true/);
 for(const shard of ["accountsA","accountsB","accountsC"]){
  assert.match(api,new RegExp(shard+"\\.keyedAreaEntitlementsReady===true"));
  assert.match(api,new RegExp(shard+"\\.planAreaEntitlementsTable===true"));
  assert.match(api,new RegExp(shard+"\\.membershipAreaPermissionsTable===true"));
 }
 assert.match(api,/directory\.areaOperationsReady===true/);
 assert.match(api,/directory\.areaRegistryTable===true/);
 assert.match(api,/directory\.areaAccessAuditTable===true/);
 assert.match(api,/directory\.areaCapacityPoliciesReady===true/);
 assert.match(api,/directory\.areaCapacityPoliciesTable===true/);
 assert.doesNotMatch(api,/&&profileIdentityReady===true/);
 assert.match(api,/databases:\{accountsA,accountsB,accountsC,directory\}/);
});
test("health requires all three account shards and the directory to be ready",()=>{
 for(const shard of ["accountsA","accountsB","accountsC"]){
  assert.match(api,new RegExp(shard+"\\.state===\"connected\""));
  assert.match(api,new RegExp(shard+"\\.plansTableExists===true"));
  assert.match(api,new RegExp(shard+"\\.entitlementFunctionExists===true"));
 }
 assert.match(api,/directory\.state==="connected"/);
 assert.match(api,/directory\.activeShards===3/);
 assert.match(api,/stripeCheckoutConfigured&&stripeWebhookConfigured/);
 assert.match(api,/const commerceReady=stripeCheckoutConfigured&&stripeWebhookConfigured/);
 assert.match(api,/const ok=coreReady/);
 assert.match(api,/coreReady,/);
 assert.match(api,/commerceReady,/);
 assert.match(api,/stripeCheckoutConfigured,/);
 assert.match(api,/const STRIPE_STATIC_CHECKOUT_READY = STRIPE_LEGACY_LINK_VALID \\|\\| Object\\.keys\\(STRIPE_PAYMENT_LINKS\\)\\.length > 0/);
 assert.match(api,/const STRIPE_PAYMENT_LINKS_CONFIGURED = hasCompleteStripePaymentLinks/);
 assert.match(api,/stripeStaticCheckoutReady:STRIPE_STATIC_CHECKOUT_READY/);
 assert.match(api,/stripeCheckoutAvailable:STRIPE_API_CONFIGURED/);

 assert.match(api,/stripeWebhookConfigured/);
 assert.match(api,/ok\?200:503,origin/);
});
test("Core API keeps Finance and Personal Dictionary data outside Neon",()=>{
 assert.doesNotMatch(api,/contentPool|CONTENT_DATABASE_URL|content_documents|content_document_revisions/);
 assert.doesNotMatch(api,/\/content\/(?:finance|personal_dictionary)/);
});
test("successful sign-in and sign-out notify other tabs to lock account-bound products",()=>{
 assert.match(shared,/function publishSessionChange\(\)/);
 assert.match(shared,/southstar\.auth-event\.v1/);
 assert.match(shared,/new BroadcastChannel\("southstar-auth"\)/);
 assert.ok(shared.includes('["/auth/login","/auth/logout","/admin/auth/login","/admin/auth/logout"].includes(path)'));
});

test("Core OPTIONS preflight allows device identity headers only for the SOUTHSTABR origin",()=>{
 assert.match(api,/"Access-Control-Allow-Headers":"Content-Type, Authorization, X-Device-ID"/);
 assert.match(api,/if \(!origin\) return new Response\(null,\{status:403\}\)/);
 assert.match(api,/const ALLOWED_ORIGIN = "https:\/\/southstabr\.github\.io"/);
});

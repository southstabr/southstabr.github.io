import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createRegistrationHandler} from "../modules/registration-flow.mjs";
const source=await readFile(new URL("../modules/registration-flow.mjs",import.meta.url),"utf8");
const index=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
test("registration persists user, subscription and Stripe payment in one transaction",()=>{
 assert.match(source,/await client\.query\("BEGIN"\)/);
 assert.match(source,/INSERT INTO public\.users/);
 assert.match(source,/username_normalized/);
 assert.match(source,/'pending','customer'/);
 assert.match(source,/password !== passwordConfirmation/);
 assert.match(source,/legal-20261230-r5/);
 assert.match(source,/INSERT INTO public\.subscriptions/);
 assert.match(source,/INSERT INTO public\.payments/);
 assert.match(source,/AUDIT_SQL\.registrationCreated/);
 assert.match(source,/await client\.query\("COMMIT"\)/);
 assert.match(source,/await client\.query\("ROLLBACK"\)/);
});
test("registration enforces the database purchase gate and uses dynamic Checkout when the server key exists",()=>{
 assert.match(source,/plan\.is_active !== true/);
 assert.match(source,/plan\.is_purchasable !== true/);
 assert.match(source,/Number\(plan\.family_seats\|\|0\)>0\?"family_owner":"individual"/);
 assert.doesNotMatch(source,/plan\.is_purchasable !== true \|\| Number\(plan\.family_seats/);
 assert.match(source,/dynamicCheckoutReady/);
 assert.match(source,/resolvePlanStripePaymentLink\(/);
 assert.doesNotMatch(source,/plan\.code!==\"essential-monthly\"/);
 assert.match(source,/stripeFetch\(\"https:\/\/api\.stripe\.com\/v1\/checkout\/sessions\"/);
 assert.match(index,/STRIPE_PAYMENT_LINK,STRIPE_PAYMENT_LINK_ID,STRIPE_PAYMENT_LINKS,STRIPE_SECRET_KEY,AUDIT_SQL/);
});
test("registration saves the Stripe order reference and checkout URL before returning it",()=>{
 assert.match(source,/buildStripePaymentLink\(staticPaymentLink\.url, orderId\)/);
 assert.match(source,/stripePaymentLinkMatchesCheckoutUrl/);
 assert.match(index,/STRIPE_PAYMENT_LINKS/);
 assert.match(source,/provider_order_id/);
 assert.match(source,/checkout_url/);
 assert.match(source,/commitDirectoryRegistration/);
 assert.match(source,/createPendingRegistrationSession\(createdUser\.id,req\)/);
});
test("the public plan endpoint exposes the database purchase gate and Stripe webhook route",()=>{
 assert.match(index,/p\.is_purchasable/);
 assert.match(index,/path==="\/webhooks\/stripe"/);
 assert.doesNotMatch(index,/infinitepay/i);
});
test("three-shard routing and independent recovery endpoints are present",()=>{
 assert.match(index,/ACCOUNTS_C_DATABASE_URL/);
 assert.match(index,/path==="\/auth\/recovery\/create"/);
 assert.match(index,/path==="\/auth\/recovery\/reset"/);
 assert.match(index,/activeShards===3/);
});
test("shard allocation is per-username and per-shard, with configurable capacity controls",()=>{
 const start=index.indexOf("async function reserveRegistrationShard");
 const end=index.indexOf("const directorySessionCache",start);
 const allocator=index.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(allocator,/pg_advisory_xact_lock\(hashtext\(\$1\),hashtext\('account-reservation'\)\)/);
 assert.doesNotMatch(allocator,/ORDER BY shard_id FOR UPDATE/);
 assert.match(allocator,/max_accounts IS NULL OR account_count\+live_reservations<max_accounts/);
 assert.match(allocator,/max_pending_reservations IS NULL OR live_reservations<max_pending_reservations/);
 assert.match(index,/account_count=account_count\+1/);
 assert.match(index,/max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:8000/);
});


test("a valid Essential registration creates a pending account and a correctly scoped BRL 15 Stripe checkout",async()=>{
 const userId="11111111-1111-4111-8111-111111111111";
 const subscriptionId="22222222-2222-4222-8222-222222222222";
 const paymentId="33333333-3333-4333-8333-333333333333";
 const planId="44444444-4444-4444-8444-444444444444";
 const orderId="55555555-5555-4555-8555-555555555555";
 const calls=[];
 let directoryCommit=null,sessionUser=null;
 const client={
  async query(sql,params=[]){
   calls.push({sql,params});
   if(sql.startsWith("SELECT id,username,password_hash,status FROM public.users"))return {rows:[],rowCount:0};
   if(sql.startsWith("INSERT INTO public.users"))return {rows:[{id:userId,username:"newuser",password_hash:"digest",status:"pending"}],rowCount:1};
   if(sql.startsWith("SELECT pay.id"))return {rows:[],rowCount:0};
   if(sql.startsWith("INSERT INTO public.subscriptions"))return {rows:[{id:subscriptionId}],rowCount:1};
   if(sql.startsWith("INSERT INTO public.payments"))return {rows:[{id:paymentId,provider_order_id:orderId,checkout_url:"https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02?client_reference_id="+orderId,amount_cents:1500}],rowCount:1};
   return {rows:[],rowCount:1};
  },
  release(){}
 };
 const pool={
  async query(sql,params=[]){
   calls.push({sql,params});
   if(sql.startsWith("SELECT id,code,name,price_cents,currency,billing_interval"))return {rows:[{id:planId,code:"essential-monthly",name:"Essential",price_cents:1500,currency:"BRL",billing_interval:"monthly",is_active:true,is_purchasable:true}],rowCount:1};
   return {rows:[],rowCount:1};
  },
  async connect(){return client;}
 };
 const handler=createRegistrationHandler({
  pool,
  bodyOf:async req=>req.body,
  json:(body,status=200,origin,headers={})=>({body,status,origin,headers}),
  usernameOf:value=>String(value||"").trim(),
  passwordHash:async()=> "digest",
  passwordMatches:async()=>false,
  randomUUID:()=>orderId,
  STRIPE_PAYMENT_LINK:"https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02",
  STRIPE_PAYMENT_LINK_ID:"plink_1UriWmRjnjJqSnyYj55GiR0a",
  AUDIT_SQL:{registrationCreated:"AUDIT_REGISTRATION_CREATED"},
  createPendingRegistrationSession:async id=>{sessionUser=id;return "pending-session-token";},
  buildSessionCookie:token=>"southstabr.session="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax",
  PENDING_SESSION_MAX_AGE:900,
  commitDirectoryRegistration:async(...args)=>{directoryCommit=args;}
 });
 const response=await handler({body:{
  username:"newuser",password:"a-long-enough-password",passwordConfirmation:"a-long-enough-password",
  planId,termsAccepted:true,privacyAccepted:true
 }},"https://southstabr.github.io");
 assert.equal(response.status,201);
 assert.equal(response.body.status,"awaiting_payment");
 assert.equal(response.body.amountCents,1500);
 assert.equal(response.body.currency,"BRL");
 assert.equal(response.body.accessDays,30);
 assert.equal(response.body.renewal,"manual");
 assert.equal(response.body.orderReference,orderId);
 assert.ok(response.body.checkoutUrl.startsWith("https://buy.stripe.com/eVq6oJcqwaZYdt41MQ6EU02"));
 assert.ok(response.body.checkoutUrl.includes("client_reference_id="+orderId));
 assert.ok(response.headers["Set-Cookie"].includes("HttpOnly"));
 assert.ok(response.headers["Set-Cookie"].includes("Secure"));
 assert.equal(sessionUser,userId);
 assert.equal(directoryCommit[0],userId);
 assert.equal(directoryCommit[1],"newuser");
 assert.equal(directoryCommit[3],"pending");
 assert.ok(calls.some(x=>x.sql.includes("INSERT INTO public.users")));
 assert.ok(calls.some(x=>x.sql.includes("INSERT INTO public.subscriptions")&&x.sql.includes("'pending_review'")));
 assert.ok(calls.some(x=>x.sql.includes("INSERT INTO public.payments")&&x.sql.includes("'pending_review'")));
 assert.ok(calls.some(x=>x.sql==="AUDIT_REGISTRATION_CREATED"));
 assert.ok(calls.some(x=>x.sql==="COMMIT"));
});


test("family guest registration safely resumes the same accepted account after a directory write failure",()=>{
 const start=index.indexOf("async function registerFamilyInvitation(req, origin) {");
 const end=index.indexOf("\n}\n\nlet publicPlansCache",start);
 const handler=index.slice(start,end);
 assert.ok(start>=0&&end>start);
 const existing=handler.indexOf("if (existing.rowCount)");
 const directoryCommit=handler.indexOf("commitDirectoryRegistration(createdUser.id,createdUser.username,null,\"active\")");
 assert.ok(existing>=0&&directoryCommit>existing);
 const recovery=handler.slice(existing,directoryCommit);
 assert.ok(recovery.includes('invite.status !== "accepted" || invite.accepted_by_user_id !== row.id'));
 assert.ok(recovery.includes('row.status !== "active" || row.account_type !== "family_guest"'));
 assert.ok(recovery.includes("public.account_memberships WHERE owner_user_id=$1 AND member_user_id=$2 AND role='guest' AND status='active'"));
 assert.ok(recovery.includes("passwordMatches(password,row.password_hash)"));
 assert.ok(recovery.includes("alreadyAccepted = true"));
 assert.ok(handler.includes("resumed:alreadyAccepted"));
 assert.ok(handler.includes("createPersistentSession(createdUser.id,req)"));
});

test("invalid or expired family invitations are rejected before inserting a guest account",()=>{
 const start=index.indexOf("async function registerFamilyInvitation(req, origin) {");
 const end=index.indexOf("\n}\n\nlet publicPlansCache",start);
 const handler=index.slice(start,end);
 const inviteCheck=handler.indexOf("const invitationResult = await client.query(");
 const userInsert=handler.indexOf("INSERT INTO public.users");
 assert.ok(inviteCheck>=0&&userInsert>inviteCheck);
 const validation=handler.slice(inviteCheck,userInsert);
 assert.ok(validation.includes('invite.status === "pending" && new Date(invite.expires_at) <= new Date()'));
 assert.ok(validation.includes("invitation_unavailable"));
 assert.ok(index.includes("SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL LIMIT 1"));
});

test("dynamic registration checkout prices the selected database plan and stores the Stripe session before returning",async()=>{
 const userId="11111111-1111-4111-8111-111111111111",subscriptionId="22222222-2222-4222-8222-222222222222";
 const paymentId="33333333-3333-4333-8333-333333333333",planId="44444444-4444-4444-8444-444444444444",orderId="55555555-5555-4555-8555-555555555555";
 const calls=[];let stripeRequest=null;
 const client={
  async query(sql,params=[]){calls.push({sql,params});
   if(sql.startsWith("SELECT id,username,password_hash,status FROM public.users"))return {rows:[],rowCount:0};
   if(sql.startsWith("INSERT INTO public.users"))return {rows:[{id:userId,username:"newuser",password_hash:"digest",status:"pending"}],rowCount:1};
   if(sql.startsWith("SELECT pay.id"))return {rows:[],rowCount:0};
   if(sql.startsWith("INSERT INTO public.subscriptions"))return {rows:[{id:subscriptionId}],rowCount:1};
   if(sql.startsWith("INSERT INTO public.payments"))return {rows:[{id:paymentId,provider_payment_id:"pending:"+orderId,provider_order_id:orderId,checkout_url:null,amount_cents:2500}],rowCount:1};
   return {rows:[],rowCount:1};
  },release(){}
 };
 const pool={
  async query(sql,params=[]){calls.push({sql,params});
   if(sql.startsWith("SELECT id,code,name,price_cents,currency,billing_interval"))return {rows:[{id:planId,code:"plus-monthly",name:"Plus",price_cents:2500,currency:"BRL",billing_interval:"monthly",is_active:true,is_purchasable:true}],rowCount:1};
   return {rows:[],rowCount:1};
  },async connect(){return client;}
 };
 const handler=createRegistrationHandler({
  pool,bodyOf:async req=>req.body,json:(body,status=200,origin,headers={})=>({body,status,origin,headers}),
  usernameOf:value=>String(value||"").trim(),passwordHash:async()=>"digest",passwordMatches:async()=>false,randomUUID:()=>orderId,
  STRIPE_PAYMENT_LINK:"",STRIPE_PAYMENT_LINK_ID:"",STRIPE_SECRET_KEY:"sk_test_example",
  stripeFetch:async(url,options)=>{stripeRequest={url,options};return {ok:true,json:async()=>({id:"cs_test_session",url:"https://checkout.stripe.com/c/pay/cs_test_session"})};},
  AUDIT_SQL:{registrationCreated:"AUDIT_REGISTRATION_CREATED"},
  createPendingRegistrationSession:async()=>"pending-session-token",
  buildSessionCookie:token=>"southstabr.session="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax",
  PENDING_SESSION_MAX_AGE:900,commitDirectoryRegistration:async()=>{}
 });
 const response=await handler({body:{username:"newuser",password:"a-long-enough-password",passwordConfirmation:"a-long-enough-password",planId,termsAccepted:true,privacyAccepted:true}},"https://southstabr.github.io");
 assert.equal(response.status,201);
 assert.equal(response.body.amountCents,2500);
 assert.equal(response.body.checkoutUrl,"https://checkout.stripe.com/c/pay/cs_test_session");
 assert.ok(stripeRequest.options.headers["Idempotency-Key"].includes(paymentId));
 const params=new URLSearchParams(stripeRequest.options.body);
 assert.equal(params.get("line_items[0][price_data][unit_amount]"),"2500");
 assert.equal(params.get("metadata[plan_id]"),planId);
 assert.equal(params.get("metadata[user_id]"),userId);
 assert.ok(calls.some(x=>x.sql.includes("UPDATE public.payments SET provider_payment_id=$2,checkout_url=$3")));
});


test("registration enforces a 3–24 character username and a 10–64 character password before database access",async()=>{
 const planId="44444444-4444-4444-8444-444444444444";
 let databaseTouched=false;
 const handler=createRegistrationHandler({
  bodyOf:async req=>req.body,
  json:(body,status=200,origin)=>({body,status,origin}),
  usernameOf:value=>String(value||"").trim(),
  pool:{query:async()=>{databaseTouched=true;throw new Error("Database should not be reached for invalid credentials.");}}
 });
 const base={
  username:"validuser",
  password:"a-long-enough-password",
  passwordConfirmation:"a-long-enough-password",
  planId,termsAccepted:true,privacyAccepted:true
 };
 const invalid=[
  {...base,username:"u".repeat(25)},
  {...base,username:"ab"},
  {...base,password:"p".repeat(65),passwordConfirmation:"p".repeat(65)},
  {...base,password:"p".repeat(9),passwordConfirmation:"p".repeat(9)}
 ];
 for(const body of invalid){
  const response=await handler({body},"https://southstabr.github.io");
  assert.equal(response.status,400);
  assert.equal(response.body.error,"invalid_registration");
 }
 assert.equal(databaseTouched,false);
});

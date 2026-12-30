import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRenewalHandler } from "../modules/renewal-flow.mjs";
import { resolvePlanStripePaymentLink } from "../modules/stripe-payment-links.mjs";

const source = await readFile(new URL("../modules/renewal-flow.mjs", import.meta.url), "utf8");
const plans = [
  {code:"essential-monthly",name:"Essential",price:1500,seats:0,id:"10000000-0000-4000-8000-000000000001",linkId:"plink_essential01",url:"https://buy.stripe.com/essential01"},
  {code:"plus-monthly",name:"Plus",price:2500,seats:0,id:"10000000-0000-4000-8000-000000000002",linkId:"plink_plus0001",url:"https://buy.stripe.com/plus0001"},
  {code:"premium-monthly",name:"Premium",price:4000,seats:0,id:"10000000-0000-4000-8000-000000000003",linkId:"plink_premium01",url:"https://buy.stripe.com/premium01"},
  {code:"family-premium-monthly",name:"Family Premium",price:5500,seats:2,id:"10000000-0000-4000-8000-000000000004",linkId:"plink_familyprem1",url:"https://buy.stripe.com/familyprem1"},
  {code:"family-advanced-monthly",name:"Family Advanced",price:7000,seats:4,id:"10000000-0000-4000-8000-000000000005",linkId:"plink_familyadv1",url:"https://buy.stripe.com/familyadv1"}
];
const links=Object.fromEntries(plans.filter(plan=>plan.code!=="essential-monthly").map(plan=>[
  plan.code,{id:plan.linkId,url:plan.url}
]));
const essentialUrl=plans[0].url,essentialId=plans[0].linkId;

test("renewal order creation serializes concurrent requests by locking the account", () => {
  const lock = source.indexOf("FOR UPDATE");
  const pending = source.indexOf("const pendingResult");
  const insert = source.indexOf("INSERT INTO public.payments");
  assert.ok(lock >= 0 && pending > lock && insert > pending);
});

test("renewal enforces the backend purchase gate and resolves a trusted plan-specific Stripe link", () => {
  assert.match(source, /plan\.is_purchasable !== true/);
  assert.match(source, /resolvePlanStripePaymentLink\(/);
  assert.match(source, /stripePaymentLinkMatchesCheckoutUrl\(/);
  assert.doesNotMatch(source, /plan\.code !== "essential-monthly"/);
  assert.doesNotMatch(source, /Number\(plan\.price_cents\) !== 1500/);
});

test("renewal checkout creates a correctly priced, plan-specific 30-day order for all five active plans", async () => {
  for (const [index, plan] of plans.entries()) {
    const userId="aaaaaaaa-aaaa-4aaa-8aaa-"+String(index+1).padStart(12,"0");
    const subscriptionId="bbbbbbbb-bbbb-4bbb-8bbb-"+String(index+1).padStart(12,"0");
    const orderId="dddddddd-dddd-4ddd-8ddd-"+String(index+1).padStart(12,"0");
    const calls=[];
    const client={
      async query(sql,params=[]) {
        calls.push({sql,params});
        if(sql.startsWith("SELECT id,status,account_type FROM public.users"))return {rows:[{id:userId,status:"active",account_type:plan.seats>0?"family_owner":"individual"}],rowCount:1};
        if(sql.startsWith("SELECT sub.id"))return {rows:[],rowCount:0};
        if(sql.startsWith("SELECT pay.id"))return {rows:[],rowCount:0};
        if(sql.startsWith("INSERT INTO public.subscriptions"))return {rows:[{id:subscriptionId}],rowCount:1};
        if(sql.startsWith("INSERT INTO public.payments"))return {rows:[{id:"payment"+index,provider_order_id:params[3],checkout_url:params[4],amount_cents:params[5]}],rowCount:1};
        return {rows:[],rowCount:1};
      },
      release(){}
    };
    const pool={
      async query(sql) {
        if(sql.startsWith("SELECT id,code,name,price_cents,currency,billing_interval"))return {rows:[{
          id:plan.id,code:plan.code,name:plan.name,price_cents:plan.price,currency:"BRL",
          billing_interval:"monthly",is_active:true,is_purchasable:true,billing_mode:"manual",family_seats:plan.seats
        }],rowCount:1};
        return {rows:[],rowCount:0};
      },
      async connect(){return client;}
    };
    let directoryPayment=null;
    const handler=createRenewalHandler({
      pool,bodyOf:async()=>({planId:plan.id}),
      json:(body,status=200,origin,headers={})=>({body,status,origin,headers}),
      identity:async()=>({id:userId}),
      randomUUID:()=>orderId,
      STRIPE_PAYMENT_LINK:essentialUrl,STRIPE_PAYMENT_LINK_ID:essentialId,STRIPE_PAYMENT_LINKS:links,
      AUDIT_SQL:{renewalCheckoutCreated:"AUDIT_RENEWAL_CREATED"},
      commitDirectoryPayment:async(user,payment)=>{directoryPayment={user,payment};}
    });
    const response=await handler({}, "https://southstabr.github.io");
    const expectedLink=resolvePlanStripePaymentLink(plan.code,links,essentialUrl,essentialId);
    const checkout=new URL(response.body.checkoutUrl);
    assert.equal(response.status,201,plan.code);
    assert.equal(response.body.amountCents,plan.price,plan.code);
    assert.equal(response.body.currency,"BRL",plan.code);
    assert.equal(response.body.accessDays,30,plan.code);
    assert.equal(response.body.renewal,"manual",plan.code);
    assert.equal(checkout.origin+checkout.pathname,expectedLink.url,plan.code);
    assert.equal(checkout.searchParams.get("client_reference_id"),orderId,plan.code);
    assert.equal(directoryPayment.user,userId,plan.code);
    assert.equal(directoryPayment.payment.checkout_url,response.body.checkoutUrl,plan.code);
    assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO public.subscriptions")&&call.params.includes("manual")),plan.code);
  }
});

test("Family guests cannot use the renewal flow to purchase a Family or individual membership", async()=>{
  const plan=plans[0];
  let rolledBack=false;
  const client={
    async query(sql) {
      if(sql==="BEGIN")return {rows:[],rowCount:0};
      if(sql.startsWith("SELECT id,status,account_type FROM public.users"))return {rows:[{id:"guest",status:"active",account_type:"family_guest"}],rowCount:1};
      if(sql==="ROLLBACK"){rolledBack=true;return {rows:[],rowCount:0};}
      return {rows:[],rowCount:0};
    },
    release(){}
  };
  const handler=createRenewalHandler({
    pool:{
      query:async()=>({rows:[{id:plan.id,code:plan.code,name:plan.name,price_cents:plan.price,currency:"BRL",billing_interval:"monthly",is_active:true,is_purchasable:true,billing_mode:"manual",family_seats:0}],rowCount:1}),
      connect:async()=>client
    },
    bodyOf:async()=>({planId:plan.id}),
    json:(body,status=200)=>({body,status}),
    identity:async()=>({id:"guest"}),
    randomUUID:()=>"dddddddd-dddd-4ddd-8ddd-000000000001",
    STRIPE_PAYMENT_LINK:essentialUrl,STRIPE_PAYMENT_LINK_ID:essentialId,STRIPE_PAYMENT_LINKS:links,
    AUDIT_SQL:{renewalCheckoutCreated:"AUDIT_RENEWAL_CREATED"},
    commitDirectoryPayment:async()=>{}
  });
  const response=await handler({},"https://southstabr.github.io");
  assert.equal(response.status,409);
  assert.equal(response.body.error,"account_unavailable");
  assert.equal(rolledBack,true);
});

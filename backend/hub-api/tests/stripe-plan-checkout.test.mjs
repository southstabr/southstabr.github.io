import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRegistrationHandler } from "../modules/registration-flow.mjs";
import { createPaymentHandlers } from "../modules/payment-flow.mjs";
import {
  parseStripePaymentLinks,
  resolvePlanStripePaymentLink,
  stripePaymentLinkMatchesCheckoutUrl,
  hasCompleteStripePaymentLinks
} from "../modules/stripe-payment-links.mjs";

const plans = [
  { code:"essential-monthly", name:"Essential", price:1500, familySeats:0, id:"10000000-0000-4000-8000-000000000001", linkId:"plink_essential01", path:"/essential01" },
  { code:"plus-monthly", name:"Plus", price:2500, familySeats:0, id:"10000000-0000-4000-8000-000000000002", linkId:"plink_plus0001", path:"/plus0001" },
  { code:"premium-monthly", name:"Premium", price:4000, familySeats:0, id:"10000000-0000-4000-8000-000000000003", linkId:"plink_premium01", path:"/premium01" },
  { code:"family-premium-monthly", name:"Family Premium", price:5500, familySeats:2, id:"10000000-0000-4000-8000-000000000004", linkId:"plink_familyprem1", path:"/familyprem1" },
  { code:"family-advanced-monthly", name:"Family Advanced", price:7000, familySeats:4, id:"10000000-0000-4000-8000-000000000005", linkId:"plink_familyadv1", path:"/familyadv1" }
];
const essentialUrl="https://buy.stripe.com/essential01";
const essentialId="plink_essential01";
const links=Object.fromEntries(plans.filter(p=>p.code!=="essential-monthly").map(p=>[
  p.code,{id:p.linkId,url:"https://buy.stripe.com"+p.path}
]));

test("plan payment-link configuration rejects untrusted hosts and duplicate IDs",()=>{
  const config=parseStripePaymentLinks({
    "plus-monthly":{id:"plink_shared01",url:"https://buy.stripe.com/plus001"},
    "premium-monthly":{id:"plink_shared01",url:"https://buy.stripe.com/premium01"},
    "family-premium-monthly":{id:"plink_badhost01",url:"https://evil.example/pay"},
    "family-advanced-monthly":{id:"plink_badquery01",url:"https://buy.stripe.com/family01?redirect=evil"}
  });
  assert.deepEqual(Object.keys(config),["plus-monthly"]);
});

test("the checkout map covers the five active plans and excludes retired Family Ultimate",()=>{
  assert.equal(hasCompleteStripePaymentLinks(links,essentialUrl,essentialId),true);
  assert.equal(resolvePlanStripePaymentLink("family-ultimate-monthly",links,essentialUrl,essentialId),null);
  const missing={...links};
  delete missing["family-advanced-monthly"];
  assert.equal(hasCompleteStripePaymentLinks(missing,essentialUrl,essentialId),false);
});

test("a saved static checkout URL must match both its configured link and order reference",()=>{
  const link=resolvePlanStripePaymentLink("plus-monthly",links,essentialUrl,essentialId);
  const order="55555555-5555-4555-8555-555555555555";
  assert.equal(stripePaymentLinkMatchesCheckoutUrl(link.url+"?client_reference_id="+order,link,order),true);
  assert.equal(stripePaymentLinkMatchesCheckoutUrl(link.url+"?client_reference_id=other",link,order),false);
  assert.equal(stripePaymentLinkMatchesCheckoutUrl("https://evil.example/"+order,link,order),false);
});

test("registration creates the correct pending account and a plan-specific BRL checkout for all five active plans",async()=>{
  for(let i=0;i<plans.length;i++){
    const plan=plans[i];
    const userId="aaaaaaaa-aaaa-4aaa-8aaa-"+String(i+1).padStart(12,"0");
    const subscriptionId="bbbbbbbb-bbbb-4bbb-8bbb-"+String(i+1).padStart(12,"0");
    const orderId="dddddddd-dddd-4ddd-8ddd-"+String(i+1).padStart(12,"0");
    const calls=[];
    let directoryPayment=null;
    const client={
      async query(sql,params=[]){
        calls.push({sql,params});
        if(sql.startsWith("SELECT id,username,password_hash,status FROM public.users"))return {rows:[],rowCount:0};
        if(sql.startsWith("INSERT INTO public.users"))return {rows:[{id:userId,username:"member"+i,password_hash:"digest",status:"pending"}],rowCount:1};
        if(sql.startsWith("SELECT pay.id"))return {rows:[],rowCount:0};
        if(sql.startsWith("INSERT INTO public.subscriptions"))return {rows:[{id:subscriptionId}],rowCount:1};
        if(sql.startsWith("INSERT INTO public.payments"))return {rows:[{
          id:"payment"+i,provider_payment_id:params[2],provider_order_id:params[3],
          checkout_url:params[4],amount_cents:params[5]
        }],rowCount:1};
        return {rows:[],rowCount:1};
      },
      release(){}
    };
    const pool={
      async query(sql){
        if(sql.startsWith("SELECT id,code,name,price_cents,currency,billing_interval")){
          return {rows:[{
            id:plan.id,code:plan.code,name:plan.name,price_cents:plan.price,currency:"BRL",
            billing_interval:"monthly",is_active:true,is_purchasable:true,family_seats:plan.familySeats,
            stripe_product_id:"prod_"+plan.code
          }],rowCount:1};
        }
        return {rows:[],rowCount:1};
      },
      async connect(){return client;}
    };
    const handler=createRegistrationHandler({
      pool,bodyOf:async req=>req.body,
      json:(body,status=200,origin,headers={})=>({body,status,origin,headers}),
      usernameOf:value=>String(value||"").trim(),
      passwordHash:async()=>"digest",passwordMatches:async()=>false,randomUUID:()=>orderId,
      STRIPE_PAYMENT_LINK:essentialUrl,STRIPE_PAYMENT_LINK_ID:essentialId,STRIPE_PAYMENT_LINKS:links,
      STRIPE_SECRET_KEY:"",AUDIT_SQL:{registrationCreated:"AUDIT_REGISTRATION_CREATED"},
      createPendingRegistrationSession:async()=>"pending-session",
      buildSessionCookie:token=>"southstabr.session="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax",
      PENDING_SESSION_MAX_AGE:172800,
      commitDirectoryRegistration:async(_id,_username,payment)=>{directoryPayment=payment;}
    });
    const response=await handler({body:{
      username:"member"+String(i+1).padStart(2,"0"),password:"a-long-enough-password",
      passwordConfirmation:"a-long-enough-password",planId:plan.id,termsAccepted:true,privacyAccepted:true
    }},"https://southstabr.github.io");
    const link=resolvePlanStripePaymentLink(plan.code,links,essentialUrl,essentialId);
    const checkout=new URL(response.body.checkoutUrl);
    assert.equal(response.status,201,plan.code);
    assert.equal(response.body.amountCents,plan.price,plan.code);
    assert.equal(response.body.currency,"BRL",plan.code);
    assert.equal(checkout.origin+checkout.pathname,link.url,plan.code);
    assert.equal(checkout.searchParams.get("client_reference_id"),orderId,plan.code);
    assert.equal(directoryPayment.checkout_url,response.body.checkoutUrl,plan.code);
    const insertedUser=calls.find(x=>x.sql.startsWith("INSERT INTO public.users"));
    assert.equal(insertedUser.params[3],plan.familySeats>0?"family_owner":"individual",plan.code);
  }
});

test("signed paid webhooks activate each mapped one-time plan only against its own link and amount",async()=>{
  for(const plan of plans.filter(p=>p.code!=="essential-monthly")){
    const secret="whsec_mapped_plan_test";
    const timestamp=String(Math.floor(Date.now()/1000));
    const orderReference="order_"+plan.code;
    const payment={
      id:"payment_"+plan.code,user_id:"user_"+plan.code,subscription_id:"subrow_"+plan.code,
      status:"pending_review",amount_cents:plan.price,currency:"BRL",
      provider_payment_id:null,provider_order_id:orderReference,plan_code:plan.code,
      plan_id:plan.id,stripe_product_id:"prod_"+plan.code,stripe_price_id:"price_"+plan.code,
      billing_mode:"manual"
    };
    const session={
      id:"cs_live_"+plan.code,livemode:true,client_reference_id:orderReference,
      mode:"payment",status:"complete",payment_status:"paid",payment_link:links[plan.code].id,
      currency:"brl",amount_total:plan.price,payment_intent:"pi_live_"+plan.code,customer:"cus_live_"+plan.code
    };
    const rawBody=JSON.stringify({id:"evt_live_"+plan.code,type:"checkout.session.completed",livemode:true,data:{object:session}});
    const signature=createHmac("sha256",secret).update(timestamp+"."+rawBody).digest("hex");
    const calls=[];
    const client={
      async query(sql,params=[]){
        calls.push({sql,params});
        if(sql.includes("FOR UPDATE"))return {rows:[{...payment}],rowCount:1};
        return {rows:[],rowCount:1};
      },
      release(){}
    };
    const pool={
      async query(sql,params=[]){
        calls.push({sql,params});
        if(sql.startsWith("SELECT pay.id"))return {rows:[payment],rowCount:1};
        if(sql.startsWith("INSERT INTO public.payment_events"))return {rows:[{id:"event_"+plan.code}],rowCount:1};
        return {rows:[],rowCount:1};
      },
      async connect(){return client;}
    };
    let activated=null;
    const handler=createPaymentHandlers({
      pool,json:(body,status=200)=>({body,status}),
      STRIPE_WEBHOOK_SECRET:secret,STRIPE_PAYMENT_LINK:essentialUrl,
      STRIPE_PAYMENT_LINK_ID:essentialId,STRIPE_PAYMENT_LINKS:links,
      AUDIT_SQL:{paymentConfirmed:"AUDIT_PAYMENT_CONFIRMED"},
      onPaymentConfirmed:async userId=>{activated=userId;}
    });
    const result=await handler.stripeWebhook({
      text:async()=>rawBody,
      headers:{get:name=>name.toLowerCase()==="stripe-signature"?"t="+timestamp+",v1="+signature:null}
    });
    assert.equal(result.status,200,plan.code);
    assert.equal(result.body.confirmed,true,plan.code);
    assert.equal(activated,payment.user_id,plan.code);
    assert.ok(calls.some(x=>x.sql.startsWith("UPDATE public.payments SET status='approved'")),plan.code);
    assert.ok(calls.some(x=>x.sql.startsWith("UPDATE public.subscriptions SET status='active'")),plan.code);
    assert.ok(calls.some(x=>x.sql.startsWith("UPDATE public.users SET status='active'")),plan.code);
  }
});

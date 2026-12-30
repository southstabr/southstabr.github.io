import { createHash } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SITE = "https://southstabr.github.io";
const STRIPE = "https://api.stripe.com/v1";
const POLICY_VERSION = "simultaneous-use-review-v1";
const hash = value => createHash("sha256").update(String(value)).digest("hex");

export function buildConcurrencySignal(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const devices = [...new Set(safeRows.map(row => typeof row.device_key_hash === "string" ? row.device_key_hash : "").filter(Boolean))].sort();
  if (devices.length < 2) return null;
  return { fingerprint: hash(devices.join("|")), deviceCount: devices.length, deviceHashes: devices, sessionIds: [...new Set(safeRows.map(row => row.id).filter(Boolean))] };
}

export function progressiveOccurrenceAction(number) {
  const n = Math.max(1, Math.trunc(Number(number) || 1));
  return n <= 3 ? { kind: "warning", level: n } : { kind: "penalty_review", level: null };
}

export function createCommercialHandlers(deps) {
  const { pool, directoryPool, identity, bodyOf, json, randomUUID, currentShardId,
    STRIPE_SECRET_KEY = "", stripeFetch = globalThis.fetch, commitDirectoryPayment } = deps;
  const stripeReady = () => /^sk_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY) && typeof stripeFetch === "function";

  async function signedIn(req, origin) {
    const user = await identity(req);
    return user || { response: json({ error: "unauthorized", message: "Sign in to manage your membership." }, 401, origin) };
  }
  async function admin(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user;
    return user.role === "admin" ? user : { response: json({ error: "forbidden", message: "Administrator access is required." }, 403, origin) };
  }
  async function stripeCheckout(orderId, cents, currency, title, description, metadata, key) {
    if (!stripeReady()) throw Object.assign(new Error("Stripe API credentials are not configured."), { code: "stripe_not_configured" });
    if (!Number.isSafeInteger(Number(cents)) || Number(cents) < 100 || !/^[A-Z]{3}$/.test(currency)) throw Object.assign(new Error("Invalid server-side price."), { code: "invalid_amount" });
    const p = new URLSearchParams();
    p.set("mode", "payment"); p.set("client_reference_id", orderId);
    p.set("line_items[0][quantity]", "1");
    p.set("line_items[0][price_data][currency]", currency.toLowerCase());
    p.set("line_items[0][price_data][unit_amount]", String(cents));
    p.set("line_items[0][price_data][product_data][name]", String(title).slice(0, 120));
    if (description) p.set("line_items[0][price_data][product_data][description]", String(description).slice(0, 450));
    p.set("success_url", SITE + "/dashboard/?billing=success&order=" + encodeURIComponent(orderId));
    p.set("cancel_url", SITE + "/dashboard/?billing=cancelled&order=" + encodeURIComponent(orderId));
    for (const [k,v] of Object.entries(metadata || {})) {
      if (v === null || v === undefined) continue;
      p.set("metadata[" + k + "]", String(v).slice(0, 500));
      p.set("payment_intent_data[metadata][" + k + "]", String(v).slice(0, 500));
    }
    p.set("metadata[source]", "southstabr_core");
    p.set("payment_intent_data[metadata][source]", "southstabr_core");
    const response = await stripeFetch(STRIPE + "/checkout/sessions", {
      method: "POST", headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": key }, body: p.toString()
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.id !== "string" || !data.id.startsWith("cs_") || typeof data.url !== "string" || !data.url.startsWith("https://checkout.stripe.com/")) {
      throw Object.assign(new Error(data?.error?.message || "Stripe checkout could not be created."), { code: "stripe_checkout_failed" });
    }
    return data;
  }
  async function routeCharge(charge) {
    const mapped = await directoryPool.query(
      "INSERT INTO public.account_charge_directory(provider,provider_order_id,charge_id,user_id,shard_id) VALUES('stripe',$1,$2,$3,$4) ON CONFLICT(provider,provider_order_id) DO UPDATE SET updated_at=NOW() WHERE public.account_charge_directory.charge_id=EXCLUDED.charge_id AND public.account_charge_directory.user_id=EXCLUDED.user_id AND public.account_charge_directory.shard_id=EXCLUDED.shard_id RETURNING charge_id",
      [charge.provider_order_id, charge.id, charge.owner_user_id, currentShardId()]
    );
    if (!mapped.rowCount) throw new Error("Charge routing conflict.");
  }
  async function createChargeCheckout(charge, extra = {}) {
    // Persist webhook routing before Stripe can emit the Checkout Session event.
    await routeCharge(charge);
    const session = await stripeCheckout(charge.provider_order_id, Number(charge.amount_cents), String(charge.currency || "BRL").trim(),
      charge.charge_type === "plan_change_fee" ? "Southstabr plan change fee" : "Southstabr account charge",
      charge.charge_type === "penalty" ? "A charge following an administrator-reviewed account occurrence." : "A separately disclosed account operation charge.",
      { charge_id: charge.id, charge_type: charge.charge_type, owner_user_id: charge.owner_user_id, ...extra }, "southstabr-charge-" + charge.id);
    await pool.query("UPDATE public.account_charges SET status='awaiting_payment',checkout_session_id=$2,checkout_url=$3,provider_customer_id=$4,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment')",
      [charge.id, session.id, session.url, typeof session.customer === "string" ? session.customer : null]);
    return session;
  }

  async function overview(req, origin) {
    const user = await signedIn(req, origin); if (user.response) return user.response;
    const ownerRes = await pool.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [user.id]);
    const owner = ownerRes.rows[0]?.owner_user_id || user.id;
    const [plans, subs, charges, warnings, signals, changes] = await Promise.all([
      pool.query("SELECT id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order FROM public.plans WHERE is_active=TRUE OR $1='admin' ORDER BY sort_order,billing_interval",[user.role]),
      pool.query("SELECT s.id,s.plan_id,s.status,s.price_cents,s.currency,s.current_period_start,s.current_period_end,s.cancel_at_period_end,p.code AS plan_code,p.name AS plan_name,p.price_cents AS listed_price_cents,p.billing_interval FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 1", [owner]),
      pool.query("SELECT id,charge_type,status,amount_cents,currency,checkout_url,due_at,created_at,paid_at,metadata FROM public.account_charges WHERE owner_user_id=$1 ORDER BY created_at DESC LIMIT 20", [owner]),
      pool.query("SELECT w.id,w.warning_level,w.policy_version,w.state,w.issued_at,w.acknowledged_at,o.occurrence_number,o.status AS occurrence_status,o.detected_at FROM public.account_warnings w JOIN public.account_occurrences o ON o.id=w.occurrence_id WHERE w.owner_user_id=$1 ORDER BY w.issued_at DESC LIMIT 20", [owner]),
      pool.query("SELECT id,review_status,signal_count,last_seen_at,created_at,context FROM public.account_session_events WHERE owner_user_id=$1 AND event_type='concurrent_use_detected' ORDER BY last_seen_at DESC LIMIT 20", [owner]),
      pool.query("SELECT r.id,r.status,r.fee_amount_cents,r.fee_currency,r.created_at,r.completed_at,p.name AS requested_plan_name FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.user_id=$1 ORDER BY r.created_at DESC LIMIT 10", [owner])
    ]);
    return json({ ok:true, account:{userId:user.id,ownerUserId:owner,role:user.role}, catalogue:plans.rows, subscription:subs.rows[0]||null,
      charges:charges.rows, warnings:warnings.rows, concurrencySignals:signals.rows.map(x=>({id:x.id,state:x.review_status,lastSeenAt:x.last_seen_at,createdAt:x.created_at,
        signalCount:Number(x.signal_count||1),deviceCount:Number(x.context?.deviceCount||0),description:"Concurrent sessions are a review signal, not proof of profile sharing."})),
      planChanges:changes.rows, stripeCheckoutAvailable:stripeReady() }, 200, origin);
  }

  async function createPlanCheckout(req, origin) {
    const user = await signedIn(req, origin); if (user.response) return user.response;
    if (!stripeReady()) return json({error:"stripe_not_configured",message:"Secure checkout is unavailable. No payment has been started."},503,origin);
    const body = await bodyOf(req);
    let planId = typeof body.planId === "string" ? body.planId : "";
    if (!planId) {
      const prev = await pool.query("SELECT plan_id FROM public.subscriptions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",[user.id]);
      planId = prev.rows[0]?.plan_id || (await pool.query("SELECT id FROM public.plans WHERE code='essential-monthly' AND is_active=TRUE AND is_purchasable=TRUE LIMIT 1")).rows[0]?.id || "";
    }
    if (!UUID.test(planId)) return json({error:"invalid_plan",message:"Choose an available plan."},400,origin);
    const planRes = await pool.query("SELECT id,code,name,price_cents,currency,is_active,is_purchasable FROM public.plans WHERE id=$1 LIMIT 1",[planId]);
    const plan = planRes.rows[0];
    if (!plan || !plan.is_active || !plan.is_purchasable || plan.currency !== "BRL" || !Number.isSafeInteger(Number(plan.price_cents))) return json({error:"plan_unavailable",message:"This plan is not approved for purchase."},409,origin);

    const client = await pool.connect(); let payment;
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE",[user.id]);
      if (!locked.rowCount || locked.rows[0].status !== "active" || locked.rows[0].account_type === "family_guest") {
        await client.query("ROLLBACK"); return json({error:"account_unavailable",message:"This account cannot buy an individual membership."},409,origin);
      }
      const active = await client.query("SELECT id FROM public.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>NOW() AND public.subscription_has_valid_entitlement(id) LIMIT 1",[user.id]);
      if (active.rowCount) { await client.query("ROLLBACK"); return json({error:"membership_still_active",message:"Use the plan-change flow while your current membership is active."},409,origin); }
      const pending = await client.query("SELECT pay.id,pay.provider_order_id,pay.provider_payment_id,pay.checkout_url,pay.amount_cents,pay.currency,sub.id AS subscription_id,sub.plan_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",[user.id]);
      if (pending.rows.length > 1 || (pending.rows[0] && pending.rows[0].plan_id !== plan.id)) {
        await client.query("ROLLBACK"); return json({error:"checkout_conflict",message:"Resolve the pending checkout before changing plans."},409,origin);
      }
      if (pending.rows[0]) payment = {...pending.rows[0],user_id:user.id,plan_id:plan.id,plan_name:plan.name};
      else {
        const sub = await client.query("INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,cancel_at_period_end) VALUES($1,$2,'pending_review',$3,$4,FALSE) RETURNING id",[user.id,plan.id,plan.price_cents,plan.currency]);
        const order = randomUUID();
        const saved = await client.query("INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,amount_cents,currency,status) VALUES($1,$2,'stripe',$3,$4,$5,$6,'pending_review') RETURNING id,user_id,subscription_id,provider_order_id,amount_cents,currency",[user.id,sub.rows[0].id,"pending:"+order,order,plan.price_cents,plan.currency]);
        payment = {...saved.rows[0],plan_id:plan.id,plan_name:plan.name};
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>{}); console.error("Commercial checkout persistence failed",error.message);
      return json({error:"checkout_record_failed",message:"The order could not be saved; no payment was started."},503,origin);
    } finally { client.release(); }

    try {
      let session;
      if (payment.provider_payment_id?.startsWith("cs_") && payment.checkout_url?.startsWith("https://checkout.stripe.com/")) session={id:payment.provider_payment_id,url:payment.checkout_url};
      else {
        session = await stripeCheckout(payment.provider_order_id,Number(payment.amount_cents),payment.currency,"Southstabr "+payment.plan_name+" membership",
          "One-time payment for 30 days. Manual renewal; no automatic debit.",
          {payment_id:payment.id,user_id:user.id,plan_id:payment.plan_id,billing_model:"one_time_30_days"},"southstabr-membership-"+payment.id);
        await pool.query("UPDATE public.payments SET provider_payment_id=$2,checkout_url=$3,checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review'",[payment.id,session.id,session.url]);
      }
      if (typeof commitDirectoryPayment !== "function") throw new Error("Directory payment mapping is not configured.");
      await commitDirectoryPayment(user.id,{id:payment.id,subscription_id:payment.subscription_id,provider:"stripe",provider_order_id:payment.provider_order_id});
      return json({ok:true,status:"awaiting_payment",orderReference:payment.provider_order_id,checkoutUrl:session.url,amountCents:Number(payment.amount_cents),currency:payment.currency,accessDays:30,renewal:"manual"},201,origin);
    } catch (error) {
      await pool.query("UPDATE public.payments SET checkout_url=NULL WHERE id=$1 AND status='pending_review'",[payment.id]).catch(()=>{});
      return json({error:error.code||"stripe_checkout_failed",message:"Secure checkout could not be created. No payment URL was issued."},error.code==="stripe_not_configured"?503:502,origin);
    }
  }

  async function changePlan(req, origin) {
    const user=await signedIn(req,origin); if(user.response)return user.response;
    if(!stripeReady())return json({error:"stripe_not_configured",message:"Plan changes are unavailable until the server Stripe API key is configured."},503,origin);
    const body=await bodyOf(req), planId=typeof body.planId==="string"?body.planId:"";
    if(!UUID.test(planId))return json({error:"invalid_plan",message:"Choose a valid plan."},400,origin);
    const policyRes=await pool.query("SELECT id,version,amount_cents,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1");
    const policy=policyRes.rows[0];
    if(!policy||!Number.isSafeInteger(Number(policy.amount_cents))||Number(policy.amount_cents)<100)return json({error:"fee_policy_unavailable",message:"No published and effective plan-change fee exists. No charge or plan change was created."},409,origin);
    const p=await pool.query("SELECT id,name,currency,is_active,is_purchasable FROM public.plans WHERE id=$1 LIMIT 1",[planId]);
    const target=p.rows[0]; if(!target||!target.is_active||!target.is_purchasable||target.currency!==policy.currency)return json({error:"plan_unavailable",message:"The requested plan is unavailable."},409,origin);
    const client=await pool.connect(); let request,charge;
    try {
      await client.query("BEGIN");
      const locked=await client.query("SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE",[user.id]);
      if(!locked.rowCount||locked.rows[0].status!=="active"||locked.rows[0].account_type==="family_guest"){await client.query("ROLLBACK");return json({error:"account_unavailable",message:"This account cannot change its plan."},409,origin);}
      const active=await client.query("SELECT s.id,s.plan_id FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR UPDATE",[user.id]);
      if(!active.rowCount||active.rows[0].plan_id===planId){await client.query("ROLLBACK");return json({error:active.rowCount?"same_plan":"active_membership_required",message:active.rowCount?"This is already the active plan.":"An active membership is required."},409,origin);}
      const pending=await client.query("SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment') LIMIT 1 FOR UPDATE",[user.id]);
      if(pending.rowCount){await client.query("ROLLBACK");return json({error:"plan_change_pending",message:"Resolve the existing plan-change request first."},409,origin);}
      const order=randomUUID();
      const savedReq=await client.query("INSERT INTO public.plan_change_requests(user_id,current_subscription_id,requested_plan_id,fee_amount_cents,fee_currency,status,policy_id) VALUES($1,$2,$3,$4,$5,'awaiting_payment',$6) RETURNING id",[user.id,active.rows[0].id,planId,policy.amount_cents,policy.currency,policy.id]);
      const savedCharge=await client.query("INSERT INTO public.account_charges(owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,metadata) VALUES($1,'plan_change_fee','draft','stripe',$2,$3,$4,$5,$6::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency",
        [user.id,order,"plan-change:"+savedReq.rows[0].id,policy.amount_cents,policy.currency,JSON.stringify({planChangeRequestId:savedReq.rows[0].id,currentPlanId:active.rows[0].plan_id,requestedPlanId:planId,requestedPlanName:target.name,policyId:policy.id,policyVersion:policy.version,policyDocumentUrl:policy.policy_document_url})]);
      charge=savedCharge.rows[0]; request={id:savedReq.rows[0].id,targetPlanName:target.name};
      await client.query("UPDATE public.plan_change_requests SET charge_id=$2 WHERE id=$1",[request.id,charge.id]);
      await client.query("COMMIT");
    } catch(error){await client.query("ROLLBACK").catch(()=>{});console.error("Plan-change request failed",error.message);return json({error:"plan_change_record_failed",message:"The request could not be saved. No payment was started."},503,origin);}
    finally{client.release();}
    try{
      const session=await createChargeCheckout(charge,{plan_change_request_id:request.id,target_plan_id:planId});
      return json({ok:true,status:"awaiting_payment",requestId:request.id,checkoutUrl:session.url,amountCents:Number(charge.amount_cents),currency:charge.currency,requestedPlan:request.targetPlanName},201,origin);
    }catch(error){
      await pool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});
      await pool.query("UPDATE public.plan_change_requests SET status='requested',updated_at=NOW() WHERE id=$1 AND status='awaiting_payment'",[request.id]).catch(()=>{});
      return json({error:error.code||"stripe_checkout_failed",message:"The plan remains unchanged because its fee checkout failed."},502,origin);
    }
  }

  async function reviewOccurrence(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),eventId=typeof body.eventId==="string"?body.eventId:"";
    const decision=["confirmed","dismissed"].includes(body.decision)?body.decision:"",reason=typeof body.reason==="string"?body.reason.trim().slice(0,1000):"";
    if(!UUID.test(eventId)||!decision||reason.length<8)return json({error:"invalid_review",message:"A valid signal, decision and review note of at least eight characters are required."},400,origin);
    const client=await pool.connect();let charge=null,responseBody;
    try{
      await client.query("BEGIN");
      const r=await client.query("SELECT id,owner_user_id,user_id,session_id,signal_fingerprint,review_status,context FROM public.account_session_events WHERE id=$1 AND event_type='concurrent_use_detected' FOR UPDATE",[eventId]);
      const signal=r.rows[0];if(!signal||signal.review_status!=="pending"){await client.query("ROLLBACK");return json({error:"signal_not_reviewable",message:"This signal is no longer pending review."},409,origin);}
      if(decision==="dismissed"){
        await client.query("UPDATE public.account_session_events SET review_status='dismissed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1",[eventId,reason,user.id]);
        await client.query("COMMIT");return json({ok:true,decision:"dismissed"},200,origin);
      }
      await client.query("SELECT id FROM public.users WHERE id=$1 FOR UPDATE",[signal.owner_user_id]);
      const previous=await client.query("SELECT count(*)::int AS total FROM public.account_occurrences WHERE owner_user_id=$1 AND status<>'void'",[signal.owner_user_id]);
      const n=Number(previous.rows[0]?.total||0)+1,action=progressiveOccurrenceAction(n);
      const occurrence=await client.query("INSERT INTO public.account_occurrences(owner_user_id,related_user_id,occurrence_number,occurrence_type,status,context,source_session_event_id,reviewed_by,review_note,policy_version) VALUES($1,$2,$3,'simultaneous_profile_use',$4,$5::jsonb,$6,$7,$8,$9) RETURNING id,occurrence_number,status",
        [signal.owner_user_id,signal.user_id,Math.min(n,4),action.kind==="warning"?"warning_issued":"penalty_pending",JSON.stringify({...signal.context,reviewDecision:"confirmed",signalOnly:true,reviewReason:reason}),eventId,user.id,reason,POLICY_VERSION]);
      await client.query("UPDATE public.account_session_events SET review_status='confirmed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1",[eventId,reason,user.id]);
      if(action.kind==="warning"){
        await client.query("INSERT INTO public.account_warnings(occurrence_id,owner_user_id,warning_level,policy_version,state) VALUES($1,$2,$3,$4,'issued') ON CONFLICT(occurrence_id) DO NOTHING",[occurrence.rows[0].id,signal.owner_user_id,action.level,POLICY_VERSION]);
        await client.query("INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,device_key_hash,event_type,context,review_status) VALUES($1,$2,$3,$4,'warning_issued',$5::jsonb,'not_applicable')",
          [signal.owner_user_id,signal.user_id,signal.session_id,signal.signal_fingerprint,JSON.stringify({occurrenceId:occurrence.rows[0].id,warningLevel:action.level,sourceSignalId:eventId})]);
        responseBody={ok:true,decision:"confirmed",occurrence:occurrence.rows[0],warning:{level:action.level,policyVersion:POLICY_VERSION},penalty:null};
      }else{
        const p=await client.query("SELECT id,version,amount_cents,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1 FOR SHARE");
        const policy=p.rows[0];
        if(policy&&stripeReady()&&Number(policy.amount_cents)>=100){
          const order=randomUUID();
          const saved=await client.query("INSERT INTO public.account_charges(owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,related_occurrence_id,metadata) VALUES($1,'penalty','draft','stripe',$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT(idempotency_key) DO UPDATE SET updated_at=NOW() RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency",
            [signal.owner_user_id,order,"penalty:"+occurrence.rows[0].id,policy.amount_cents,policy.currency,occurrence.rows[0].id,JSON.stringify({occurrenceId:occurrence.rows[0].id,policyId:policy.id,policyVersion:policy.version,policyDocumentUrl:policy.policy_document_url,reviewReason:reason})]);
          charge=saved.rows[0];
        }
        await client.query("INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,device_key_hash,event_type,context,review_status) VALUES($1,$2,$3,$4,'penalty_created',$5::jsonb,'not_applicable')",
          [signal.owner_user_id,signal.user_id,signal.session_id,signal.signal_fingerprint,JSON.stringify({occurrenceId:occurrence.rows[0].id,chargeCreated:Boolean(charge),policyConfigured:Boolean(policy)})]);
        responseBody={ok:true,decision:"confirmed",occurrence:occurrence.rows[0],warning:null,penalty:{pending:true,chargeCreated:Boolean(charge),policyConfigured:Boolean(policy),checkoutConfigured:stripeReady()}};
      }
      await client.query("COMMIT");
    }catch(error){await client.query("ROLLBACK").catch(()=>{});console.error("Concurrency review failed",error.message);return json({error:"review_failed",message:"The review could not be saved."},503,origin);}
    finally{client.release();}
    if(charge){
      try{const session=await createChargeCheckout(charge,{occurrence_id:responseBody.occurrence.id});responseBody.penalty.checkoutUrl=session.url;responseBody.penalty.amountCents=Number(charge.amount_cents);responseBody.penalty.currency=charge.currency;}
      catch(error){await pool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});responseBody.penalty.checkoutError=error.code||"checkout_failed";}
    }
    return json(responseBody,200,origin);
  }

  async function acknowledgeWarning(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),id=typeof body.warningId==="string"?body.warningId:"";
    if(!UUID.test(id))return json({error:"invalid_warning"},400,origin);
    const r=await pool.query("UPDATE public.account_warnings w SET state='acknowledged',acknowledged_at=NOW() FROM public.account_memberships m WHERE w.id=$1 AND w.state='issued' AND (w.owner_user_id=$2 OR (m.member_user_id=$2 AND m.owner_user_id=w.owner_user_id AND m.status='active')) RETURNING w.id,w.warning_level,w.state,w.acknowledged_at",[id,user.id]);
    if(!r.rowCount)return json({error:"warning_not_available"},404,origin);
    return json({ok:true,warning:r.rows[0]},200,origin);
  }

  async function publishPolicy(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),code=["plan_change_fee","simultaneous_use_penalty"].includes(body.policyCode)?body.policyCode:"";
    const version=typeof body.version==="string"?body.version.trim().slice(0,80):"",amount=Number(body.amountCents);
    const url=typeof body.documentUrl==="string"?body.documentUrl.trim():"",effective=typeof body.effectiveAt==="string"?new Date(body.effectiveAt):null;
    if(!code||!version||!Number.isSafeInteger(amount)||amount<100||!url.startsWith(SITE+"/")||!effective||Number.isNaN(effective.getTime())||effective.getTime()<Date.now()-60000)
      return json({error:"invalid_policy",message:"Use a version, positive BRL amount, official HTTPS policy URL and valid effective date."},400,origin);
    try{
      const r=await pool.query("WITH disabled AS (UPDATE public.commercial_policies SET enabled=FALSE,updated_at=NOW() WHERE policy_code=$1 AND enabled=TRUE) INSERT INTO public.commercial_policies(policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at,created_by) VALUES($1,$2,$3,'BRL',TRUE,$4,NOW(),$5,$6) RETURNING id,policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at",[code,version,amount,url,effective.toISOString(),user.id]);
      return json({ok:true,policy:r.rows[0]},201,origin);
    }catch(error){console.error("Policy publish failed",error.message);return json({error:"policy_publish_failed"},503,origin);}
  }

  async function savePlan(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req);
    const planId=typeof body.planId==="string"?body.planId:"";
    const code=typeof body.code==="string"?body.code.trim().toLowerCase():"";
    const name=typeof body.name==="string"?body.name.trim():"";
    const description=typeof body.description==="string"?body.description.trim().slice(0,2000):"";
    const price=Number(body.priceCents);
    const currency=typeof body.currency==="string"?body.currency:"BRL";
    const interval=typeof body.billingInterval==="string"?body.billingInterval:"monthly";
    const tier=typeof body.tierCode==="string"?body.tierCode:"";
    const seats=Number(body.familySeats);
    const sort=Number(body.sortOrder);
    const active=body.isActive===true;
    const purchasable=body.isPurchasable===true;
    const supportedTiers=new Set(["essential","plus","premium","family-premium","family-advanced","family-ultimate"]);
    if((planId&&!UUID.test(planId))||(!planId&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code))||
      name.length<2||name.length>100||!Number.isSafeInteger(price)||price<100||
      currency!=="BRL"||interval!=="monthly"||!supportedTiers.has(tier)||
      !Number.isInteger(seats)||seats<0||seats>20||
      !Number.isInteger(sort)||sort<0||sort>9999||
      typeof body.isActive!=="boolean"||typeof body.isPurchasable!=="boolean"){
      return json({error:"invalid_plan",message:"Use a unique plan code, name, BRL price, monthly interval, supported tier, 0–20 family seats and explicit availability settings."},400,origin);
    }
    if(purchasable&&!active)return json({error:"inactive_plan_cannot_be_sold",message:"An inactive plan cannot be enabled for purchase."},409,origin);
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      let existing=null;
      if(planId){
        const found=await client.query("SELECT id,code,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable FROM public.plans WHERE id=$1 FOR UPDATE",[planId]);
        existing=found.rows[0]||null;
        if(!existing){await client.query("ROLLBACK");return json({error:"plan_not_found"},404,origin);}
      }else{
        const collision=await client.query("SELECT id FROM public.plans WHERE code=$1 LIMIT 1",[code]);
        if(collision.rowCount){await client.query("ROLLBACK");return json({error:"plan_code_conflict",message:"This plan code already exists."},409,origin);}
      }
      if(existing){
        const entitlementShapeChanged=existing.tier_code!==tier||Number(existing.family_seats)!==seats;
        const deactivating=existing.is_active&&!active;
        if(entitlementShapeChanged||deactivating){
          const attached=await client.query("SELECT id FROM public.subscriptions WHERE plan_id=$1 AND status='active' AND current_period_end>NOW() LIMIT 1",[planId]);
          if(attached.rowCount){
            await client.query("ROLLBACK");
            return json({error:"plan_has_active_memberships",message:"This plan has active memberships. Its access tier, family-seat allowance and active status cannot be changed until those memberships have ended or been migrated."},409,origin);
          }
        }
      }
      const priceChanged=existing&&(Number(existing.price_cents)!==price||existing.currency!==currency||existing.billing_interval!==interval);
      if((purchasable&&!stripeReady()&&!(existing?.is_purchasable&&!priceChanged))||(existing?.is_purchasable&&priceChanged&&!stripeReady())){
        await client.query("ROLLBACK");
        return json({error:"stripe_not_configured",message:"The Stripe API credential is required before enabling a new plan or changing the price of a plan already on sale."},409,origin);
      }
      let saved;
      if(existing){
        saved=await client.query("UPDATE public.plans SET name=$2,description=$3,price_cents=$4,currency=$5,billing_interval=$6,tier_code=$7,family_seats=$8,is_active=$9,is_purchasable=$10,sort_order=$11 WHERE id=$1 RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
          [planId,name,description||null,price,currency,interval,tier,seats,active,active&&purchasable,sort]);
      }else{
        saved=await client.query("INSERT INTO public.plans(code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
          [code,name,description||null,price,currency,interval,tier,seats,active,active&&purchasable,sort]);
      }
      await client.query("COMMIT");
      return json({ok:true,plan:saved.rows[0]},200,origin);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Commercial plan save failed",error.message);
      return json({error:"plan_save_failed",message:"The plan could not be saved. Existing subscriptions and payments were not changed."},503,origin);
    }finally{client.release();}
  }

  async function setPlanAvailability(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),id=typeof body.planId==="string"?body.planId:"";
    if(!UUID.test(id)||typeof body.isPurchasable!=="boolean")return json({error:"invalid_plan_update"},400,origin);
    if(body.isPurchasable&&!stripeReady())return json({error:"stripe_not_configured",message:"Configure the server Stripe secret before enabling checkout."},409,origin);
    const r=await pool.query("UPDATE public.plans SET is_purchasable=$2 WHERE id=$1 AND is_active=TRUE AND price_cents>=100 AND currency='BRL' RETURNING id,code,name,price_cents,currency,is_active,is_purchasable",[id,body.isPurchasable]);
    if(!r.rowCount)return json({error:"plan_unavailable"},409,origin);
    return json({ok:true,plan:r.rows[0]},200,origin);
  }

  async function handleChargeWebhook(event){
    const session=event?.data?.object||{},order=typeof session.client_reference_id==="string"?session.client_reference_id:"";
    const allowed=["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"];
    if(!order||!allowed.includes(event?.type))return null;
    const lookup=await pool.query("SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,related_occurrence_id,metadata FROM public.account_charges WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1",[order]);
    const charge=lookup.rows[0];if(!charge)return null;
    const raw=JSON.stringify(event),digest=hash(raw);
    const inserted=await pool.query("INSERT INTO public.account_charge_events(provider,provider_event_id,event_type,charge_id,payload_sha256,processing_status) VALUES('stripe',$1,$2,$3,$4,'received') ON CONFLICT(provider,provider_event_id) DO UPDATE SET processing_status='received',payload_sha256=EXCLUDED.payload_sha256,received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE public.account_charge_events.processing_status IN ('received','failed') RETURNING id",[event.id,event.type,charge.id,digest]);
    if(!inserted.rowCount)return {ok:true,duplicate:true,charge:charge.id};
    const eventId=inserted.rows[0].id;
    const setEvent=(status,result)=>pool.query("UPDATE public.account_charge_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",[eventId,status,JSON.stringify(result||{})]);
    if(event.type==="checkout.session.async_payment_failed"||event.type==="checkout.session.expired"){
      const next=event.type.endsWith("expired")?"cancelled":"failed";
      await pool.query("UPDATE public.account_charges SET status=$2,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment')",[charge.id,next]);
      if(charge.charge_type==="plan_change_fee")await pool.query("UPDATE public.plan_change_requests SET status='expired',updated_at=NOW() WHERE charge_id=$1 AND status IN ('awaiting_payment','requested')",[charge.id]);
      await setEvent("processed",{status:next});return {ok:true,processed:true,status:next};
    }
    if(event.type==="checkout.session.completed"&&session.payment_status!=="paid"){await setEvent("processed",{pending:true,paymentStatus:session.payment_status||null});return {ok:true,pending:true};}
    const valid=session.livemode===true&&session.id?.startsWith("cs_")&&session.status==="complete"&&session.mode==="payment"&&session.payment_status==="paid"&&
      session.client_reference_id===charge.provider_order_id&&session.metadata?.charge_id===charge.id&&Number(session.amount_total)===Number(charge.amount_cents)&&
      String(session.currency||"").toUpperCase()===String(charge.currency).trim().toUpperCase();
    if(!valid){await setEvent("manual_review",{reason:"checkout_session_mismatch"});return {ok:true,manualReview:true};}
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const locked=await client.query("SELECT id,status,charge_type,related_occurrence_id,metadata FROM public.account_charges WHERE id=$1 FOR UPDATE",[charge.id]);
      const current=locked.rows[0];
      if(!current){await client.query("UPDATE public.account_charge_events SET processing_status='ignored',processed_at=NOW() WHERE id=$1",[eventId]);await client.query("COMMIT");return {ok:true,ignored:true};}
      if(current.status==="paid"){await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({alreadyPaid:true})]);await client.query("COMMIT");return {ok:true,alreadyPaid:true};}
      if(!["draft","awaiting_payment"].includes(current.status)){await client.query("UPDATE public.account_charge_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({reason:"charge_not_payable"})]);await client.query("COMMIT");return {ok:true,manualReview:true};}
      await client.query("UPDATE public.account_charges SET status='paid',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,paid_at=NOW(),updated_at=NOW() WHERE id=$1",
        [charge.id,session.id,typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id||null,typeof session.customer==="string"?session.customer:session.customer?.id||null]);
      if(current.charge_type==="plan_change_fee"){
        const requestId=current.metadata?.planChangeRequestId,targetId=current.metadata?.requestedPlanId;
        if(!UUID.test(String(requestId||""))||!UUID.test(String(targetId||"")))throw new Error("Plan change metadata is invalid.");
        const change=await client.query("SELECT r.id,r.current_subscription_id,r.requested_plan_id,r.status,p.price_cents,p.currency FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.id=$1 AND r.charge_id=$2 FOR UPDATE OF r",[requestId,charge.id]);
        if(!change.rowCount||change.rows[0].requested_plan_id!==targetId||change.rows[0].status!=="awaiting_payment")throw new Error("The paid plan-change request does not match.");
        await client.query("UPDATE public.subscriptions SET plan_id=$2,price_cents=$3,currency=$4,updated_at=NOW() WHERE id=$1 AND status='active'",[change.rows[0].current_subscription_id,targetId,change.rows[0].price_cents,change.rows[0].currency]);
        await client.query("UPDATE public.plan_change_requests SET status='completed',completed_at=NOW(),updated_at=NOW() WHERE id=$1",[requestId]);
      }else if(current.charge_type==="penalty"&&current.related_occurrence_id){
        await client.query("UPDATE public.account_occurrences SET status='resolved',resolved_at=NOW() WHERE id=$1 AND status='penalty_pending'",[current.related_occurrence_id]);
      }
      await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({chargePaid:true,checkoutSessionId:session.id})]);
      await client.query("COMMIT");return {ok:true,paid:true,charge:charge.id};
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      await pool.query("UPDATE public.account_charge_events SET processing_status='failed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({reason:"charge_processing_failed"})]).catch(()=>{});
      console.error("Independent charge webhook failed",error.message);throw error;
    }finally{client.release();}
  }

  return { overview,createPlanCheckout,changePlan,reviewOccurrence,acknowledgeWarning,publishPolicy,savePlan,setPlanAvailability,handleChargeWebhook };
}

export async function observeConcurrentSessions({pool,user,sessionId,now=new Date()}){
  if(!user?.id||!sessionId)return null;
  const beat=await pool.query("UPDATE public.sessions SET last_seen_at=NOW() WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>NOW() AND last_seen_at<NOW()-INTERVAL '2 minutes' RETURNING device_key_hash",[sessionId,user.id]);
  if(!beat.rowCount||!beat.rows[0]?.device_key_hash)return null;
  const active=await pool.query("SELECT id,device_key_hash FROM public.sessions WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>NOW() AND last_seen_at>NOW()-INTERVAL '10 minutes' AND device_key_hash IS NOT NULL ORDER BY last_seen_at DESC LIMIT 8",[user.id]);
  const signal=buildConcurrencySignal(active.rows);if(!signal)return null;
  const member=await pool.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",[user.id]);
  const owner=member.rows[0]?.owner_user_id||user.id;
  // One reviewable occurrence per owner, device-set and UTC day prevents a
  // confirmed signal from generating repeated warnings on every heartbeat.
  const signalWindow=now.toISOString().slice(0,10);
  const signalFingerprint=hash(signal.fingerprint+"|"+signalWindow);
  const context={deviceCount:signal.deviceCount,sessionCount:signal.sessionIds.length,confidence:"signal_only",signalWindow,
    interpretation:"Multiple active device sessions were observed. This does not prove profile sharing.",observedDeviceHashes:signal.deviceHashes};
  const saved=await pool.query("INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,device_key_hash,event_type,context,signal_fingerprint,last_seen_at,signal_count,review_status) VALUES($1,$2,$3,$4,'concurrent_use_detected',$5::jsonb,$6,NOW(),1,'pending') ON CONFLICT(owner_user_id,signal_fingerprint) WHERE event_type='concurrent_use_detected' AND signal_fingerprint IS NOT NULL DO UPDATE SET last_seen_at=NOW(),signal_count=public.account_session_events.signal_count+1,context=EXCLUDED.context RETURNING id,review_status,signal_count",
    [owner,user.id,sessionId,beat.rows[0].device_key_hash,JSON.stringify(context),signalFingerprint]);
  return saved.rows[0]||null;
}

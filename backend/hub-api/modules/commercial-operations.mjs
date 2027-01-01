import { createHash } from "node:crypto";
import { stripeEventMatchesConfiguredMode } from "./stripe-mode.mjs";
import { calculateFirstRecurringDate, calculatePlanChangeAmounts, progressiveOccurrenceAction, validTimeZone } from "./commercial-rules.mjs";
export { progressiveOccurrenceAction };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SITE = "https://southstabr.github.io";
const STRIPE = "https://api.stripe.com/v1";
const POLICY_VERSION = "account-sharing-review-v1";
const hash = value => createHash("sha256").update(String(value)).digest("hex");

export function buildConcurrencySignal(conflict) {
  if (!conflict || !UUID.test(String(conflict.activeSessionId || "")) ||
      !UUID.test(String(conflict.requestingSessionId || "")) ||
      conflict.activeSessionId === conflict.requestingSessionId) return null;
  const operations = [conflict.activeOperationId, conflict.operationId].map(value => String(value || ""));
  if (operations.some(value => !value || value.length > 160) || operations[0] === operations[1]) return null;
  const canonical = [conflict.userId, ...[conflict.activeSessionId, conflict.requestingSessionId].sort(), ...operations.sort()].join("|");
  return { fingerprint: hash(canonical), sessionIds: [conflict.activeSessionId, conflict.requestingSessionId], operationIds: operations };
}

export function createCommercialHandlers(deps) {
  const { pool, directoryPool, identity, adminIdentity = identity, bodyOf, json, randomUUID, currentShardId,
    STRIPE_SECRET_KEY = "", stripeFetch = globalThis.fetch, commitDirectoryPayment, accountPools = null } = deps;
  const stripeReady = () => /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY) && typeof stripeFetch === "function";

  async function signedIn(req, origin) {
    const user = await identity(req);
    return user || { response: json({ error: "unauthorized", message: "Sign in to manage your membership." }, 401, origin) };
  }
  async function admin(req, origin) {
    const user = await adminIdentity(req);
    return user && user.role === "admin"
      ? user
      : { response: json({ error: "admin_unauthorized", message: "A verified Southstabr Control owner session is required." }, 401, origin) };
  }
  async function recordCommercialAudit(client, actorUserId, eventType, entityType, entityId, details) {
    await client.query(
      "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,$2,$3,$4,$5::jsonb)",
      [actorUserId || null,eventType,entityType,entityId || null,JSON.stringify(details || {})]
    );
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
  async function routeCharge(charge, shardId = currentShardId()) {
    const mapped = await directoryPool.query(
      "INSERT INTO public.account_charge_directory(provider,provider_order_id,charge_id,user_id,shard_id) VALUES('stripe',$1,$2,$3,$4) ON CONFLICT(provider,provider_order_id) DO UPDATE SET updated_at=NOW() WHERE public.account_charge_directory.charge_id=EXCLUDED.charge_id AND public.account_charge_directory.user_id=EXCLUDED.user_id AND public.account_charge_directory.shard_id=EXCLUDED.shard_id RETURNING charge_id",
      [charge.provider_order_id, charge.id, charge.owner_user_id, shardId]
    );
    if (!mapped.rowCount) throw new Error("Charge routing conflict.");
  }
  async function createChargeCheckout(charge, extra = {}, chargePool = pool, shardId = currentShardId()) {
    // Persist webhook routing before Stripe can emit the Checkout Session event.
    await routeCharge(charge, shardId);
    const checkoutAmountCents = Number(extra.checkoutAmountCents || charge.amount_cents);
    const checkoutAttempt = Math.max(1,Number(extra.checkoutAttempt || charge.metadata?.checkoutAttempt || 1));
    const checkoutMetadata = { charge_id: charge.id, charge_type: charge.charge_type, owner_user_id: charge.owner_user_id, ...extra, checkout_attempt: checkoutAttempt };
    const session = await stripeCheckout(charge.provider_order_id, checkoutAmountCents, String(charge.currency || "BRL").trim(),
      charge.charge_type === "plan_change_fee" ? "Southstabr plan change payment" : "Southstabr account charge",
      charge.charge_type === "penalty" ? "A charge following an administrator-reviewed account occurrence." : charge.charge_type === "plan_change_fee" ? "Destination plan initial payment plus the 50% plan-change fee." : "A separately disclosed account operation charge.",
      checkoutMetadata, "southstabr-charge-" + charge.id + "-" + checkoutAttempt);
    const persisted=await chargePool.query("UPDATE public.account_charges SET status='awaiting_payment',checkout_session_id=$2,checkout_url=$3,provider_customer_id=$4,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment')",
      [charge.id, session.id, session.url, typeof session.customer === "string" ? session.customer : null]);
    if(!persisted.rowCount){
      const current=await chargePool.query("SELECT status,checkout_session_id FROM public.account_charges WHERE id=$1",[charge.id]);
      const webhookAlreadySettled=current.rows[0]?.status==="paid"&&current.rows[0]?.checkout_session_id===session.id;
      if(!webhookAlreadySettled)throw Object.assign(new Error("The Checkout Session was created but its charge record could not be updated."),{code:"charge_persistence_failed"});
    }
    return session;
  }

  async function overview(req, origin) {
    const user = await signedIn(req, origin); if (user.response) return user.response;
    const ownerRes = await pool.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [user.id]);
    const owner = ownerRes.rows[0]?.owner_user_id || user.id;
    const accountSubjects=[...new Set([user.id,owner])];
    const [plans, subs, payments, charges, warnings, signals, changes, restrictions, contests, occurrences] = await Promise.all([
      pool.query("SELECT id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order,billing_mode,stripe_recurring_price_id,ARRAY(SELECT system.code FROM public.plan_area_entitlements pae JOIN public.systems system ON system.id=pae.system_id AND system.access_key=pae.access_key WHERE pae.plan_id=public.plans.id AND pae.enabled=TRUE AND system.is_active=TRUE ORDER BY system.code) AS system_codes,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',system.code,'name',system.name,'access_key',pae.access_key,'entitlements',pae.entitlements) ORDER BY system.code) FROM public.plan_area_entitlements pae JOIN public.systems system ON system.id=pae.system_id AND system.access_key=pae.access_key WHERE pae.plan_id=public.plans.id AND pae.enabled=TRUE AND system.is_active=TRUE),'[]'::jsonb) AS area_entitlements FROM public.plans WHERE is_active=TRUE OR $1='admin' ORDER BY sort_order,billing_interval",[user.role]),
      pool.query("SELECT s.id,s.plan_id,s.status,s.price_cents,s.currency,s.current_period_start,s.current_period_end,s.cancel_at_period_end,s.billing_day,s.billing_timezone,s.next_billing_at,s.billing_mode,s.provider_subscription_id,p.code AS plan_code,p.name AS plan_name,p.price_cents AS listed_price_cents,p.billing_interval FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 1", [owner]),
      pool.query("SELECT id,status,amount_cents,currency,provider,paid_at,payment_confirmed_at,due_at,created_at,provider_order_id,provider_invoice_id,provider_receipt_url FROM public.payments WHERE user_id=$1 ORDER BY COALESCE(payment_confirmed_at,paid_at,created_at) DESC LIMIT 20", [owner]),
      pool.query("SELECT id,charge_type,status,amount_cents,currency,checkout_url,checkout_session_id,due_at,created_at,paid_at,metadata FROM public.account_charges WHERE owner_user_id=$1 ORDER BY created_at DESC LIMIT 20", [owner]),
      pool.query("SELECT w.id,w.warning_level,w.policy_version,w.state,w.issued_at,w.acknowledged_at,o.occurrence_number,o.status AS occurrence_status,o.detected_at FROM public.account_warnings w JOIN public.account_occurrences o ON o.id=w.occurrence_id WHERE w.owner_user_id=ANY($1::uuid[]) ORDER BY w.issued_at DESC LIMIT 20", [accountSubjects]),
      pool.query("SELECT id,event_type,review_status,signal_count,last_seen_at,created_at,context FROM public.account_session_events WHERE owner_user_id=ANY($1::uuid[]) AND event_type IN ('concurrent_write_detected','concurrent_use_detected','account_handoff_suspected') ORDER BY last_seen_at DESC LIMIT 20", [accountSubjects]),
      pool.query("SELECT r.id,r.status,r.fee_amount_cents,r.fee_currency,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,r.first_recurring_at,r.created_at,r.completed_at,p.name AS requested_plan_name FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.user_id=$1 ORDER BY r.created_at DESC LIMIT 10", [owner])
      ,pool.query("SELECT id,owner_user_id,restriction_type,source_occurrence_id,state,applied_at,expires_at FROM public.account_access_restrictions WHERE owner_user_id=ANY($1::uuid[]) ORDER BY applied_at DESC LIMIT 20",[accountSubjects])
      ,pool.query("SELECT id,occurrence_id,owner_user_id,reason,status,review_stage,available_to_admin_at,admin_decision,admin_proposed_at,obsidian_review_after,obsidian_decision,obsidian_note,resolution_note,submitted_at,reviewed_at FROM public.account_occurrence_contests WHERE owner_user_id=ANY($1::uuid[]) ORDER BY submitted_at DESC LIMIT 20",[accountSubjects])
      ,pool.query("SELECT id,owner_user_id,related_user_id,occurrence_number,status,occurrence_type,source_session_event_id,detected_at,resolved_at,review_note,context FROM public.account_occurrences WHERE owner_user_id=ANY($1::uuid[]) ORDER BY detected_at DESC LIMIT 20",[accountSubjects])
    ]);
    return json({ ok:true, account:{userId:user.id,ownerUserId:owner,role:user.role}, catalogue:plans.rows, subscription:subs.rows[0]||null,
      payments:payments.rows, charges:charges.rows, warnings:warnings.rows, restrictions:restrictions.rows, contests:contests.rows, occurrences:occurrences.rows, concurrencySignals:signals.rows.map(x=>({id:x.id,state:x.review_status,lastSeenAt:x.last_seen_at,createdAt:x.created_at,
        signalCount:Number(x.signal_count||1),deviceCount:Number(x.context?.deviceCount||0),description:"Concurrent sessions are a review signal, not proof of profile sharing."})),
      planChanges:changes.rows, stripeCheckoutAvailable:stripeReady(),
      systemCatalog:(await pool.query("SELECT code,name,description,access_key,area_metadata,entitlement_template FROM public.systems WHERE is_active=TRUE ORDER BY name")).rows,
      areaCatalog:(await directoryPool.query("SELECT access_key,system_code,display_name,description,metadata,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at FROM public.area_access_registry ORDER BY display_name")).rows,
      areaCapacityPolicies:user.role==="admin"?(await directoryPool.query("SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key")).rows:[],
      adminQueue: user.role === "admin" && accountPools ? {
        signals: (await Promise.all(Object.entries(accountPools).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT e.id,e.owner_user_id,e.user_id,e.session_id,e.event_type,e.review_status,e.signal_count,e.last_seen_at,e.created_at,e.context,COALESCE(u.username,'Account') AS account_username FROM public.account_session_events e LEFT JOIN public.users u ON u.id=e.owner_user_id WHERE e.event_type IN ('concurrent_write_detected','concurrent_use_detected','account_handoff_suspected') AND e.review_status='pending' ORDER BY e.last_seen_at DESC LIMIT 100"
          );
          return result.rows.map(row => ({...row,shardId,signalCount:Number(row.signal_count||1),
            deviceCount:Number(row.context?.distinctDeviceCount??row.context?.deviceCount??(row.context?.deviceEvidence?.distinctDevices?2:0)),
            browserCount:Number(row.context?.distinctBrowserCount??row.context?.browserCount??(row.context?.deviceEvidence?.distinctBrowsers?2:0)),
            description:row.event_type==="account_handoff_suspected"?"Sequential session changes are a review signal, not proof of profile sharing.":
              row.event_type==="concurrent_use_detected"?"Repeated overlapping device sessions are a review signal, not proof of profile sharing.":
              "Overlapping server-side writes are a review signal, not proof of profile sharing."}));
        }))).flat().sort((a,b)=>new Date(b.last_seen_at)-new Date(a.last_seen_at)).slice(0,200),
        penaltyReviews: (await Promise.all(Object.entries(accountPools).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT o.id,o.owner_user_id,o.occurrence_number,o.status,o.detected_at,o.review_note,COALESCE(u.username,'Account') AS account_username,c.id AS charge_id,c.status AS charge_status,c.checkout_url FROM public.account_occurrences o LEFT JOIN public.users u ON u.id=o.owner_user_id LEFT JOIN LATERAL (SELECT id,status,checkout_url FROM public.account_charges WHERE related_occurrence_id=o.id AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1) c ON TRUE WHERE o.occurrence_type IN ('simultaneous_profile_use','sequential_account_handoff') AND o.status='penalty_pending' AND NOT EXISTS(SELECT 1 FROM public.account_memberships m WHERE m.member_user_id=o.owner_user_id AND m.status='active') ORDER BY o.detected_at DESC LIMIT 100"
          );
          return result.rows.map(row=>({...row,shardId}));
        }))).flat().sort((a,b)=>new Date(b.detected_at)-new Date(a.detected_at)).slice(0,200),
        contestReviews: (await Promise.all(Object.entries(accountPools).map(async ([shardId,shardPool])=>{
          const result=await shardPool.query(
            "SELECT c.id,c.occurrence_id,c.owner_user_id,c.reason,c.status,c.review_stage,c.available_to_admin_at,c.admin_decision,c.admin_proposal_digest,c.obsidian_decision,c.obsidian_note,c.submitted_at,o.occurrence_number,o.status AS occurrence_status,o.source_session_event_id,COALESCE(u.username,'Account') AS account_username FROM public.account_occurrence_contests c JOIN public.account_occurrences o ON o.id=c.occurrence_id LEFT JOIN public.users u ON u.id=c.owner_user_id WHERE c.status='pending' AND (c.review_stage='awaiting_obsidian' OR (c.review_stage='awaiting_admin' AND c.available_to_admin_at<=NOW())) ORDER BY c.submitted_at DESC LIMIT 100"
          );
          return result.rows.map(row=>({...row,shardId}));
        }))).flat().sort((a,b)=>new Date(b.submitted_at)-new Date(a.submitted_at)).slice(0,200),
        policies: (await Promise.all(Object.entries(accountPools).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT id,policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at FROM public.commercial_policies ORDER BY policy_code,created_at DESC"
          );
          return result.rows.map(row=>({...row,shardId}));
        }))).flat()
      } : null
    }, 200, origin);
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

  async function previewPlanChange(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),planId=typeof body.planId==="string"?body.planId:"";
    const billingDay=Number(body.billingDay),billingTimezone=typeof body.billingTimezone==="string"?body.billingTimezone:"";
    if(!UUID.test(planId))return json({error:"invalid_plan",message:"Choose a valid destination plan."},400,origin);
    if(!Number.isInteger(billingDay)||billingDay<1||billingDay>31||!validTimeZone(billingTimezone))
      return json({error:"invalid_billing_schedule",message:"Choose a billing day from 1 to 31 and a valid time zone."},400,origin);
    const policyResult=await pool.query("SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1");
    const policy=policyResult.rows[0];
    if(!policy||!policy.policy_document_url)return json({error:"fee_policy_unavailable",message:"No legally approved and effective plan-change policy is published. No payment or plan change was created."},409,origin);
    const targetResult=await pool.query("SELECT id,name,price_cents,currency,is_active,is_purchasable,billing_interval FROM public.plans WHERE id=$1 LIMIT 1",[planId]);
    const target=targetResult.rows[0];
    if(!target||!target.is_active||!target.is_purchasable||target.currency!==policy.currency||target.billing_interval!=="monthly")
      return json({error:"plan_unavailable",message:"The requested monthly plan is unavailable."},409,origin);
    const active=await pool.query("SELECT s.id,s.plan_id,s.status,s.current_period_end FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1",[user.id]);
    if(!active.rowCount)return json({error:"active_membership_required",message:"An active membership is required to change plans."},409,origin);
    if(active.rows[0].plan_id===planId)return json({error:"same_plan",message:"This is already the active plan."},409,origin);
    const cooldown=await pool.query("SELECT completed_at + INTERVAL '5 months' AS eligible_at FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' ORDER BY completed_at DESC LIMIT 1",[user.id]);
    if(cooldown.rowCount)return json({error:"plan_change_cooldown_active",eligibleAt:cooldown.rows[0].eligible_at,message:"Another confirmed plan change is available only after five months."},409,origin);
    const pending=await pool.query("SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment') LIMIT 1",[user.id]);
    if(pending.rowCount)return json({error:"plan_change_pending",message:"Resolve the existing plan-change request first."},409,origin);
    let amounts;
    try{amounts=calculatePlanChangeAmounts(target.price_cents);}
    catch{return json({error:"invalid_destination_price",message:"The destination plan has no valid monthly price."},409,origin);}
    let firstRecurringAt;
    try{firstRecurringAt=calculateFirstRecurringDate(new Date(),billingDay,billingTimezone);}
    catch{return json({error:"invalid_billing_schedule",message:"The next billing date could not be calculated."},400,origin);}
    return json({
      ok:true,preview:true,requestedPlan:{id:target.id,name:target.name,currency:target.currency,monthlyPriceCents:amounts.monthlyPriceCents},
      feeAmountCents:amounts.feeAmountCents,initialTotalCents:amounts.initialTotalCents,
      billingDay,billingTimezone,firstRecurringAt,transitionMonths:2,
      checkoutAvailable:stripeReady(),policyVersion:policy.version,policyDocumentUrl:policy.policy_document_url
    },200,origin);
  }

  async function changePlan(req, origin) {
    const user=await signedIn(req,origin); if(user.response)return user.response;
    if(!stripeReady())return json({error:"stripe_not_configured",message:"Plan changes are unavailable until the server Stripe API key is configured."},503,origin);
    const body=await bodyOf(req), planId=typeof body.planId==="string"?body.planId:"";
    const billingDay=Number(body.billingDay),billingTimezone=typeof body.billingTimezone==="string"?body.billingTimezone:"";
    if(!UUID.test(planId))return json({error:"invalid_plan",message:"Choose a valid plan."},400,origin);
    if(!Number.isInteger(billingDay)||billingDay<1||billingDay>31||!validTimeZone(billingTimezone))
      return json({error:"invalid_billing_schedule",message:"Choose a billing day from 1 to 31 and a valid device time zone."},400,origin);
    const policyRes=await pool.query("SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1");
    const policy=policyRes.rows[0];
    if(!policy||!policy.policy_document_url)return json({error:"fee_policy_unavailable",message:"No legally approved and effective plan-change policy is published. No charge or plan change was created."},409,origin);
    const p=await pool.query("SELECT id,name,price_cents,currency,is_active,is_purchasable,billing_interval FROM public.plans WHERE id=$1 LIMIT 1",[planId]);
    const target=p.rows[0];
    if(!target||!target.is_active||!target.is_purchasable||target.currency!==policy.currency||target.billing_interval!=="monthly")
      return json({error:"plan_unavailable",message:"The requested monthly plan is unavailable."},409,origin);
    let amounts;
    try{amounts=calculatePlanChangeAmounts(target.price_cents);}
    catch{return json({error:"invalid_destination_price",message:"The destination plan has no valid monthly price."},409,origin);}
    const previewFirstRecurringAt=calculateFirstRecurringDate(new Date(),billingDay,billingTimezone);
    const client=await pool.connect(); let request,charge;
    try {
      await client.query("BEGIN");
      const locked=await client.query("SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE",[user.id]);
      if(!locked.rowCount||locked.rows[0].status!=="active"||locked.rows[0].account_type==="family_guest"){
        await client.query("ROLLBACK");return json({error:"account_unavailable",message:"This account cannot change its plan."},409,origin);
      }
      const active=await client.query("SELECT s.id,s.plan_id FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR UPDATE",[user.id]);
      if(!active.rowCount||active.rows[0].plan_id===planId){
        await client.query("ROLLBACK");return json({error:active.rowCount?"same_plan":"active_membership_required",message:active.rowCount?"This is already the active plan.":"An active membership is required."},409,origin);
      }
      const cooldown=await client.query("SELECT completed_at + INTERVAL '5 months' AS eligible_at FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' ORDER BY completed_at DESC LIMIT 1",[user.id]);
      if(cooldown.rowCount){
        await client.query("ROLLBACK");
        return json({error:"plan_change_cooldown_active",eligibleAt:cooldown.rows[0].eligible_at,message:"A confirmed plan change can only be followed by another change after five months."},409,origin);
      }
      const pending=await client.query("SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment') LIMIT 1 FOR UPDATE",[user.id]);
      if(pending.rowCount){await client.query("ROLLBACK");return json({error:"plan_change_pending",message:"Resolve the existing plan-change request first."},409,origin);}
      const savedReq=await client.query(
        "INSERT INTO public.plan_change_requests(user_id,current_subscription_id,requested_plan_id,fee_amount_cents,fee_currency,status,policy_id,billing_day,billing_timezone,initial_plan_amount_cents,initial_total_amount_cents,first_recurring_at) VALUES($1,$2,$3,$4,$5,'awaiting_payment',$6,$7,$8,$9,$10,$11) RETURNING id",
        [user.id,active.rows[0].id,planId,amounts.feeAmountCents,target.currency,policy.id,billingDay,billingTimezone,amounts.monthlyPriceCents,amounts.initialTotalCents,previewFirstRecurringAt]);
      const order=randomUUID();
      const chargeMetadata={
        planChangeRequestId:savedReq.rows[0].id,currentPlanId:active.rows[0].plan_id,
        requestedPlanId:planId,requestedPlanName:target.name,policyId:policy.id,policyVersion:policy.version,
        policyDocumentUrl:policy.policy_document_url,initialPlanAmountCents:amounts.monthlyPriceCents,
        feeAmountCents:amounts.feeAmountCents,checkoutTotalAmountCents:amounts.initialTotalCents,
        billingDay,billingTimezone,previewFirstRecurringAt
      };
      const savedCharge=await client.query(
        "INSERT INTO public.account_charges(owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,metadata) VALUES($1,'plan_change_fee','draft','stripe',$2,$3,$4,$5,$6::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,metadata",
        [user.id,order,"plan-change:"+savedReq.rows[0].id,amounts.initialTotalCents,target.currency,JSON.stringify(chargeMetadata)]);
      charge=savedCharge.rows[0]; request={id:savedReq.rows[0].id,targetPlanName:target.name};
      await client.query("UPDATE public.plan_change_requests SET charge_id=$2 WHERE id=$1",[request.id,charge.id]);
      await client.query("COMMIT");
    } catch(error){
      await client.query("ROLLBACK").catch(()=>{});console.error("Plan-change request failed",error.message);
      return json({error:"plan_change_record_failed",message:"The request could not be saved. No payment was started."},503,origin);
    } finally{client.release();}
    try{
      const session=await createChargeCheckout(charge,{
        plan_change_request_id:request.id,target_plan_id:planId,
        checkoutAmountCents:amounts.initialTotalCents,
        initial_plan_amount_cents:amounts.monthlyPriceCents,
        change_fee_amount_cents:amounts.feeAmountCents
      });
      return json({
        ok:true,status:"awaiting_payment",requestId:request.id,checkoutUrl:session.url,
        feeAmountCents:amounts.feeAmountCents,initialPlanAmountCents:amounts.monthlyPriceCents,
        totalAmountCents:amounts.initialTotalCents,currency:target.currency,requestedPlan:request.targetPlanName,
        billingDay,billingTimezone,previewFirstRecurringAt
      },201,origin);
    }catch(error){
      await pool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});
      await pool.query("UPDATE public.plan_change_requests SET status='requested',updated_at=NOW() WHERE id=$1 AND status='awaiting_payment'",[request.id]).catch(()=>{});
      return json({error:error.code||"stripe_checkout_failed",message:"The plan remains unchanged because its fee checkout failed."},502,origin);
    }
  }

  async function cancelPlanChange(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),requestId=typeof body.requestId==="string"?body.requestId:"";
    if(!UUID.test(requestId))return json({error:"invalid_request"},400,origin);
    const client=await pool.connect();let sessionId=null,requestStatus=null;
    try{
      await client.query("BEGIN");
      const locked=await client.query(
        "SELECT r.id,r.status,r.charge_id,c.status AS charge_status,c.checkout_session_id FROM public.plan_change_requests r LEFT JOIN public.account_charges c ON c.id=r.charge_id AND c.owner_user_id=r.user_id WHERE r.id=$1 AND r.user_id=$2 FOR UPDATE OF r,c",
        [requestId,user.id]);
      const row=locked.rows[0];
      if(!row||!["requested","awaiting_confirmation","awaiting_payment"].includes(row.status)){
        await client.query("ROLLBACK");
        return json({error:"plan_change_not_cancellable",message:"Only an unpaid, pending plan-change request can be cancelled. A confirmed change remains in effect."},409,origin);
      }
      if(row.charge_status==="paid"){
        await client.query("ROLLBACK");
        return json({error:"plan_change_payment_already_received",message:"The payment has already been received. The request cannot be cancelled automatically and requires payment review."},409,origin);
      }
      sessionId=row.checkout_session_id||null;
      await client.query("UPDATE public.plan_change_requests SET status='cancelled',updated_at=NOW() WHERE id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment')",[requestId]);
      if(row.charge_id)await client.query(
        "UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('cancelledByCustomer',true,'cancelledAt',NOW()) WHERE id=$1 AND status IN ('draft','awaiting_payment','failed')",
        [row.charge_id]);
      await client.query("COMMIT");requestStatus="cancelled";
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});console.error("Plan-change cancellation failed",error.message);
      return json({error:"plan_change_cancel_failed"},503,origin);
    }finally{client.release();}
    let checkoutExpired=!sessionId;
    if(sessionId&&stripeReady()){
      try{
        const result=await stripeFetch(STRIPE+"/checkout/sessions/"+encodeURIComponent(sessionId)+"/expire",{
          method:"POST",headers:{Authorization:"Bearer "+STRIPE_SECRET_KEY,"Idempotency-Key":"southstabr-plan-change-cancel-"+requestId}
        });
        const payload=await result.json().catch(()=>({}));
        checkoutExpired=result.ok&&payload.status==="expired";
      }catch{}
    }
    return json({ok:true,status:requestStatus,checkoutExpired,message:"The unpaid plan-change request was cancelled. It does not consume the five-month change allowance; the active plan remains unchanged."},200,origin);
  }

async function reviewOccurrence(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),eventId=typeof body.eventId==="string"?body.eventId:"";
    const targetShardId=typeof body.shardId==="string"?body.shardId:(user.shardId||currentShardId());
    const targetPool=accountPools?.[targetShardId]||(targetShardId===currentShardId()?pool:null);
    const reviewerId=targetShardId===(user.shardId||currentShardId())?user.id:null;
    if(!targetPool)return json({error:"invalid_shard",message:"Choose a valid account shard for this review."},400,origin);
    const decision=["confirmed","dismissed"].includes(body.decision)?body.decision:"";
    const reason=typeof body.reason==="string"?body.reason.trim().slice(0,1000):"";
    if(!UUID.test(eventId)||!decision||reason.length<8)
      return json({error:"invalid_review",message:"A valid occurrence signal, decision and review note of at least eight characters are required."},400,origin);
    const client=await targetPool.connect();
    let charge=null,responseBody=null,revokedTokenHashes=[],revokedSessionIds=[],directorySyncComplete=true;
    const sessionEnforcement={activeSessionCount:0,keptSessionId:null,revokedSessionCount:0};
    try{
      await client.query("BEGIN");
      const found=await client.query(
        "SELECT id,owner_user_id,user_id,session_id,event_type,signal_fingerprint,review_status,context,created_at " +
        "FROM public.account_session_events WHERE id=$1 AND event_type IN ('concurrent_write_detected','concurrent_use_detected','account_handoff_suspected') FOR UPDATE",
        [eventId]);
      const signal=found.rows[0];
      if(!signal||signal.review_status!=="pending"){
        await client.query("ROLLBACK");
        return json({error:"signal_not_reviewable",message:"Only a new, unreviewed account-sharing signal can be confirmed."},409,origin);
      }
      const evidenceContext=signal.context||{};
      const evidenceReady=signal.event_type==="account_handoff_suspected"
        ?evidenceContext.sequentialPattern===true&&Number(evidenceContext.transitionCount)>=4&&
          Number(evidenceContext.deviceCount)>=5&&Number(evidenceContext.browserCount)>=3
        :signal.event_type==="concurrent_use_detected"
          ?Number(signal.signal_count)>=3&&Number(evidenceContext.distinctDeviceCount)>=2&&
            Number(evidenceContext.distinctBrowserCount)>=1&&evidenceContext.activeSessionId&&
            evidenceContext.requestingSessionId&&evidenceContext.activeSessionId!==evidenceContext.requestingSessionId
          :evidenceContext.deviceEvidence?.distinctDevices===true&&
            evidenceContext.activeSessionId&&evidenceContext.requestingSessionId&&
            evidenceContext.activeOperationId!==evidenceContext.operationId;
      if(decision==="confirmed"&&!evidenceReady){
        await client.query("ROLLBACK");
        return json({error:"insufficient_distinct_session_evidence",message:"The signal does not contain the minimum distinct-session evidence required for a warning. Dismiss it or wait for stronger corroboration."},409,origin);
      }
      if(decision==="confirmed"&&signal.event_type==="concurrent_use_detected"){
        const ids=[signal.context?.activeSessionId,signal.context?.requestingSessionId].filter(value=>UUID.test(String(value||"")));
        const verified=ids.length===2?await client.query(
          "SELECT id,device_key_hash,user_agent_hash FROM public.sessions WHERE user_id=$1 AND id=ANY($2::uuid[]) AND created_at>NOW()-INTERVAL '90 days' FOR SHARE",
          [signal.user_id,ids]):{rows:[]};
        const distinctVerifiedDevices=new Set(verified.rows.map(row=>row.device_key_hash).filter(Boolean));
        if(verified.rowCount!==2||distinctVerifiedDevices.size<2){
          await client.query("ROLLBACK");
          return json({error:"session_evidence_not_verified",message:"The active-session observation could not be matched to two distinct server-recorded devices. No warning or restriction was created."},409,origin);
        }
      }
      if(decision==="dismissed"){
        await client.query("UPDATE public.account_session_events SET review_status='dismissed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1",
          [eventId,reason,reviewerId]);
        await recordCommercialAudit(client,reviewerId,"commercial_concurrency_signal_dismissed","account_session_event",eventId,
          {adminUserId:user.id,adminShardId:currentShardId(),reason});
        await client.query("COMMIT");
        return json({ok:true,decision:"dismissed"},200,origin);
      }
      await client.query("SELECT id FROM public.users WHERE id=$1 FOR UPDATE",[signal.owner_user_id]);
      const membership=await client.query(
        "SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",
        [signal.owner_user_id]);
      const dependentGuest=membership.rowCount>0;
      const openContest=await client.query(
        "SELECT c.id FROM public.account_occurrences o JOIN public.account_occurrence_contests c ON c.occurrence_id=o.id AND c.owner_user_id=o.owner_user_id " +
        "WHERE o.owner_user_id=$1 AND o.related_user_id=$2 AND c.status='pending' LIMIT 1",
        [signal.owner_user_id,signal.user_id]);
      if(openContest.rowCount){
        await client.query("ROLLBACK");
        return json({error:"previous_occurrence_under_contest",message:"Resolve the earlier contest before progressing the warning sequence."},409,origin);
      }
      const previous=await client.query(
        "SELECT count(*)::int AS total,max(detected_at) AS last_detected_at FROM public.account_occurrences " +
        "WHERE owner_user_id=$1 AND related_user_id=$2 AND status<>'void'",
        [signal.owner_user_id,signal.user_id]);
      const n=Number(previous.rows[0]?.total||0)+1;
      if(n>=2){
        const configResult=await client.query(
          "SELECT stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at " +
          "FROM public.commercial_enforcement_config WHERE config_key='default' AND effective_at<=NOW() FOR SHARE");
        const config=configResult.rows[0],gap=config?.["stage_"+n+"_gap_seconds"];
        if(!config||!config.policy_document_url||!Number.isSafeInteger(Number(gap))||Number(gap)<=0){
          await client.query("ROLLBACK");
          return json({error:"progression_interval_not_approved",message:"The next warning stage remains inactive until its tolerance interval and customer policy are approved and published."},409,origin);
        }
        const previousAt=new Date(previous.rows[0].last_detected_at).getTime();
        const detectedAt=new Date(signal.created_at).getTime();
        if(!Number.isFinite(previousAt)||!Number.isFinite(detectedAt)||detectedAt<previousAt+Number(gap)*1000){
          await client.query("ROLLBACK");
          return json({error:"progression_interval_not_elapsed",requiredGapSeconds:Number(gap),message:"This is a new signal, but it occurred before the approved tolerance interval had elapsed."},409,origin);
        }
      }
      let penaltyPolicy=null,penaltyPlan=null;
      if(n>=4&&!dependentGuest){
        const policyResult=await client.query(
          "SELECT id,version,currency,policy_document_url FROM public.commercial_policies " +
          "WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() " +
          "ORDER BY effective_at DESC LIMIT 1 FOR SHARE");
        penaltyPolicy=policyResult.rows[0]||null;
        if(!penaltyPolicy){
          await client.query("ROLLBACK");
          return json({error:"penalty_policy_unavailable",message:"The fourth stage cannot create a penalty until the monetary policy is published and effective."},409,origin);
        }
        const planResult=await client.query(
          "SELECT s.id,s.price_cents,s.currency,p.name AS plan_name FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id " +
          "WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) " +
          "ORDER BY s.current_period_end DESC LIMIT 1 FOR SHARE OF s",
          [signal.owner_user_id]);
        penaltyPlan=planResult.rows[0]||null;
        if(!penaltyPlan||penaltyPlan.currency!==penaltyPolicy.currency||!Number.isSafeInteger(Number(penaltyPlan.price_cents))||Number(penaltyPlan.price_cents)<100){
          await client.query("ROLLBACK");
          return json({error:"active_plan_price_unavailable",message:"The active monthly plan price could not be verified. No penalty was created."},409,origin);
        }
        const order=randomUUID(),chargeId=randomUUID();
        const savedCharge=await client.query(
          "INSERT INTO public.account_charges(id,owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,metadata) " +
          "VALUES($1,$2,'penalty','draft','stripe',$3,$4,$5,$6,$7::jsonb) " +
          "RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,metadata",
          [chargeId,signal.owner_user_id,order,"penalty:"+eventId,penaltyPlan.price_cents,penaltyPlan.currency,
            JSON.stringify({sourceEventId:eventId,policyId:penaltyPolicy.id,policyVersion:penaltyPolicy.version,
              policyDocumentUrl:penaltyPolicy.policy_document_url,planId:penaltyPlan.id,planName:penaltyPlan.plan_name,
              monthlyPlanPriceCents:Number(penaltyPlan.price_cents),occurrenceNumber:4,reviewReason:reason,checkoutAttempt:1})]);
        charge=savedCharge.rows[0];
      }

      const occurrenceStatus=n>=4&&!dependentGuest?"penalty_pending":"warning_issued";
      const occurrenceType=signal.event_type==="account_handoff_suspected"
        ?"sequential_account_handoff":"simultaneous_profile_use";
      const occurrence=await client.query(
        "INSERT INTO public.account_occurrences(owner_user_id,related_user_id,occurrence_number,occurrence_type,status,context,source_session_event_id,reviewed_by,review_note,policy_version) " +
        "VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10) RETURNING id,occurrence_number,status,detected_at",
        [signal.owner_user_id,signal.user_id,Math.min(n,4),occurrenceType,occurrenceStatus,
          JSON.stringify({...signal.context,reviewDecision:"confirmed",occurrenceType,
            confidence:signal.event_type==="account_handoff_suspected"?"corroborated_sequential_handoff":"verified_concurrent_database_write",
            reviewReason:reason,dependentGuest,reviewActor:{adminShardId:currentShardId(),adminUserId:user.id}}),
          eventId,reviewerId,reason,POLICY_VERSION]);
      const occurrenceId=occurrence.rows[0].id;
      if(charge)await client.query("UPDATE public.account_charges SET related_occurrence_id=$2,metadata=metadata||jsonb_build_object('occurrenceId',$2) WHERE id=$1",[charge.id,occurrenceId]);
      await client.query("UPDATE public.account_session_events SET review_status='confirmed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1",
        [eventId,reason,reviewerId]);
      if(n<=3){
        await client.query(
          "INSERT INTO public.account_warnings(occurrence_id,owner_user_id,warning_level,policy_version,state) " +
          "VALUES($1,$2,$3,$4,'issued') ON CONFLICT(occurrence_id) DO NOTHING",
          [occurrenceId,signal.owner_user_id,n,POLICY_VERSION]);
      }
      if(n===2){
        await client.query(
          "INSERT INTO public.account_access_restrictions(owner_user_id,source_occurrence_id,restriction_type,state,applied_at,expires_at) " +
          "VALUES($1,$2,'temporary_24h','active',NOW(),NOW()+INTERVAL '24 hours') ON CONFLICT(source_occurrence_id,restriction_type) DO NOTHING",
          [signal.owner_user_id,occurrenceId]);
      }
      if(n===3){
        const active=await client.query(
          "SELECT id,token_hash,created_at,device_key_hash,user_agent_hash FROM public.sessions " +
          "WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>NOW() ORDER BY created_at ASC FOR UPDATE",
          [signal.owner_user_id]);
        sessionEnforcement.activeSessionCount=active.rows.length;
        if(active.rows.length>1){
          const history=await client.query(
            "SELECT event_type,context,created_at FROM public.account_session_events " +
            "WHERE owner_user_id=$1 AND review_status='confirmed' AND event_type IN ('concurrent_write_detected','account_handoff_suspected') " +
            "ORDER BY created_at DESC LIMIT 100",[signal.owner_user_id]);
          const scores=new Map(active.rows.map(row=>[row.id,0]));
          for(const item of history.rows){
            const context=item.context||{};
            if(context.requestingSessionId&&scores.has(context.requestingSessionId))
              scores.set(context.requestingSessionId,scores.get(context.requestingSessionId)+3);
            if(context.activeSessionId&&scores.has(context.activeSessionId))
              scores.set(context.activeSessionId,scores.get(context.activeSessionId)+1);
            if(Array.isArray(context.sessionIds)){
              for(const id of context.sessionIds)if(scores.has(id))scores.set(id,scores.get(id)+1);
            }
          }
          const keep=[...active.rows].sort((a,b)=>{
            const score=(scores.get(a.id)||0)-(scores.get(b.id)||0);
            return score||new Date(a.created_at)-new Date(b.created_at);
          })[0];
          const revoke=active.rows.filter(row=>row.id!==keep.id);
          sessionEnforcement.keptSessionId=keep.id;
          revokedSessionIds=revoke.map(row=>row.id);
          sessionEnforcement.revokedSessionCount=revokedSessionIds.length;
          const tokens=await client.query(
            "DELETE FROM public.finance_access_tokens WHERE session_id=ANY($1::uuid[]) RETURNING token_hash",
            [revokedSessionIds]);
          revokedTokenHashes=tokens.rows.map(row=>row.token_hash);
          await client.query(
            "UPDATE public.sessions SET revoked_at=NOW() WHERE id=ANY($1::uuid[]) AND revoked_at IS NULL",
            [revokedSessionIds]);
          for(const revokedId of revokedSessionIds){
            await client.query(
              "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,review_status) " +
              "VALUES($1,$1,$2,'session_revoked',$3::jsonb,'not_applicable')",
              [signal.owner_user_id,revokedId,JSON.stringify({sourceOccurrenceId:occurrenceId,stage:3,reason:"progressive_account_sharing_enforcement"})]);
          }
        }
      }
      if(n===3){
        if(!sessionEnforcement.keptSessionId&&sessionEnforcement.activeSessionCount===1){
          const remaining=await client.query("SELECT id FROM public.sessions WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>NOW() ORDER BY created_at ASC LIMIT 1",[signal.owner_user_id]);
          sessionEnforcement.keptSessionId=remaining.rows[0]?.id||null;
        }
        await client.query("UPDATE public.account_occurrences SET context=context||$2::jsonb WHERE id=$1",
          [occurrenceId,JSON.stringify({sessionEnforcement})]);
      }
      if(n>=4){
        const restrictionType=dependentGuest?"family_guest_review":"penalty_pending";
        await client.query(
          "INSERT INTO public.account_access_restrictions(owner_user_id,source_occurrence_id,restriction_type,state,applied_at) " +
          "VALUES($1,$2,$3,'active',NOW()) ON CONFLICT(source_occurrence_id,restriction_type) DO NOTHING",
          [signal.owner_user_id,occurrenceId,restrictionType]);
      }
      if(charge){
        await client.query(
          "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,review_status) " +
          "VALUES($1,$2,$3,'penalty_created',$4::jsonb,'not_applicable')",
          [signal.owner_user_id,signal.user_id,signal.session_id,
            JSON.stringify({occurrenceId,chargeId:charge.id,amountCents:Number(charge.amount_cents),policyVersion:penaltyPolicy.version})]);
      }
      await recordCommercialAudit(client,reviewerId,"commercial_occurrence_confirmed","account_occurrence",occurrenceId,{
        adminUserId:user.id,adminShardId:currentShardId(),sourceEventId:eventId,stage:n,reason,dependentGuest,
        restrictionType:n===2?"temporary_24h":n>=4?(dependentGuest?"family_guest_review":"penalty_pending"):null,
        revokedSessionCount:revokedSessionIds.length,keptSessionId:sessionEnforcement.keptSessionId,penaltyChargeCreated:Boolean(charge)
      });
      responseBody={
        ok:true,decision:"confirmed",occurrence:occurrence.rows[0],stage:n,dependentGuest,
        warning:n<=3?{level:n,policyVersion:POLICY_VERSION}:null,
        restriction:n===2?"temporary_24h":n>=4?(dependentGuest?"family_guest_review":"penalty_pending"):null,
        revokedSessionCount:revokedSessionIds.length,
        penalty:n>=4?{pending:Boolean(charge),chargeCreated:Boolean(charge),guestExempt:dependentGuest,
          policyConfigured:Boolean(penaltyPolicy),checkoutConfigured:stripeReady(),
          amountCents:charge?Number(charge.amount_cents):null}:null
      };
      await client.query("COMMIT");
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Concurrency review failed",error.message);
      return json({error:"review_failed",message:"The occurrence could not be reviewed safely."},503,origin);
    }finally{client.release();}
    try{
      if(revokedSessionIds.length){
        await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE session_id=ANY($1::uuid[]) AND revoked_at IS NULL",[revokedSessionIds]);
        if(revokedTokenHashes.length){
          await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=ANY($1::text[]) AND revoked_at IS NULL",[revokedTokenHashes]);
        }
      }
    }catch{
      directorySyncComplete=false;
    }
    if(charge){
      try{
        const session=await createChargeCheckout(charge,{occurrence_id:responseBody.occurrence.id},targetPool,targetShardId);
        responseBody.penalty.checkoutUrl=session.url;
        responseBody.penalty.amountCents=Number(charge.amount_cents);
        responseBody.penalty.currency=charge.currency;
      }catch(error){
        await targetPool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});
        responseBody.penalty.checkoutError=error.code||"checkout_failed";
      }
    }
    return json({...responseBody,directorySyncComplete,sessionRevocationReconciliationRequired:!directorySyncComplete},200,origin);
  }

    async function createPenaltyCheckout(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    if(!stripeReady())return json({error:"stripe_not_configured",message:"The Stripe API key is missing. The confirmed occurrence remains in the review queue; no payment was started."},503,origin);
    const body=await bodyOf(req),occurrenceId=typeof body.occurrenceId==="string"?body.occurrenceId:"";
    const targetShardId=typeof body.shardId==="string"?body.shardId:(user.shardId||currentShardId());
    const targetPool=accountPools?.[targetShardId]||(targetShardId===currentShardId()?pool:null);
    const reason=typeof body.reason==="string"?body.reason.trim().slice(0,1000):"";
    if(!targetPool||!UUID.test(occurrenceId)||reason.length<8)return json({error:"invalid_penalty_request",message:"Choose a valid occurrence and shard and enter an issuance note of at least eight characters."},400,origin);
    const client=await targetPool.connect();let charge=null,existingCheckout=null;
    try{
      await client.query("BEGIN");
      const occurrenceResult=await client.query(
        "SELECT id,owner_user_id,occurrence_number,status,reviewed_by,review_note,context FROM public.account_occurrences WHERE id=$1 AND occurrence_type IN ('simultaneous_profile_use','sequential_account_handoff') FOR UPDATE",
        [occurrenceId]
      );
      const occurrence=occurrenceResult.rows[0];
      if(!occurrence||occurrence.status!=="penalty_pending"||(!occurrence.reviewed_by&&!occurrence.context?.reviewActor?.adminUserId)){
        await client.query("ROLLBACK");
        return json({error:"occurrence_not_chargeable",message:"Only an administrator-confirmed occurrence awaiting penalty review can be charged."},409,origin);
      }
      const policyResult=await client.query(
        "SELECT id,version,amount_cents,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1 FOR SHARE"
      );
      const policy=policyResult.rows[0];
      if(!policy||!policy.policy_document_url){
        await client.query("ROLLBACK");
        return json({error:"penalty_policy_unavailable",message:"No approved, effective penalty policy is published on this account shard."},409,origin);
      }
      const activePlanResult=await client.query(
        "SELECT s.id,s.plan_id,s.price_cents,s.currency,p.name AS plan_name FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR SHARE OF s",
        [occurrence.owner_user_id]);
      const activePlan=activePlanResult.rows[0];
      if(!activePlan||activePlan.currency!==policy.currency||Number(activePlan.price_cents)<100){
        await client.query("ROLLBACK");
        return json({error:"active_plan_price_unavailable",message:"The current monthly plan price could not be verified. No penalty was created."},409,origin);
      }
      const priorResult=await client.query(
        "SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,checkout_url,checkout_session_id,metadata FROM public.account_charges WHERE related_occurrence_id=$1 AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [occurrenceId]
      );
      const prior=priorResult.rows[0];
      if(prior&&["paid","refunded","manual_review"].includes(prior.status)){
        await client.query("ROLLBACK");
        return json({error:"penalty_charge_already_resolved",message:"A charge for this occurrence already exists in a non-retryable state."},409,origin);
      }
      if(prior&&["draft","awaiting_payment"].includes(prior.status)){
        if(Number(prior.amount_cents)!==Number(activePlan.price_cents)){
          await client.query("ROLLBACK");
          return json({error:"penalty_amount_changed",message:"The plan price changed after this penalty was prepared. An administrator must review the amount before retrying."},409,origin);
        }
        charge=prior;
      }
      else if(prior&&["failed","cancelled"].includes(prior.status)){
        if(Number(prior.amount_cents)!==Number(prior.metadata?.monthlyPlanPriceCents)||prior.currency!==policy.currency){
          await client.query("ROLLBACK");
          return json({error:"penalty_amount_changed",message:"The original penalty amount or currency could not be verified. An administrator must review the existing charge before retrying."},409,origin);
        }
        const oldAttempt=Math.max(1,Number(prior.metadata?.checkoutAttempt||1));
        const nextAttempt=oldAttempt+(prior.checkout_session_id?1:0);
        const retry=await client.query(
          "UPDATE public.account_charges SET status='draft',checkout_url=NULL,checkout_session_id=NULL,metadata=metadata||$2::jsonb,updated_at=NOW() WHERE id=$1 AND status IN ('failed','cancelled') RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,checkout_url,checkout_session_id,metadata",
          [prior.id,JSON.stringify({checkoutAttempt:nextAttempt})]
        );
        charge=retry.rows[0]||null;
        if(!charge)throw Object.assign(new Error("The previous penalty charge is being processed and cannot be retried yet."),{code:"penalty_retry_conflict"});
      }else{
        const order=randomUUID(),chargeId=randomUUID();
        const inserted=await client.query(
          "INSERT INTO public.account_charges(id,owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,related_occurrence_id,metadata) VALUES($1,$2,'penalty','draft','stripe',$3,$4,$5,$6,$7,$8::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,checkout_url",
          [chargeId,occurrence.owner_user_id,order,"penalty:"+occurrenceId+":"+chargeId,activePlan.price_cents,activePlan.currency,occurrenceId,
            JSON.stringify({occurrenceId,policyId:policy.id,policyVersion:policy.version,policyDocumentUrl:policy.policy_document_url,reviewReason:reason,reviewedBy:user.id,issuedBy:user.id,monthlyPlanPriceCents:Number(activePlan.price_cents),planId:activePlan.plan_id,planName:activePlan.plan_name,checkoutAttempt:1})]
        );
        charge=inserted.rows[0];
      }
      await client.query(
        "UPDATE public.account_occurrences SET review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Penalty checkout authorised: '||$2),2000) WHERE id=$1",
        [occurrenceId,reason]
      );
      await recordCommercialAudit(client,targetShardId===currentShardId()?user.id:null,"commercial_penalty_checkout_issued","account_occurrence",occurrenceId,{
        adminUserId:user.id,adminShardId:currentShardId(),chargeId:charge.id,amountCents:Number(charge.amount_cents),currency:charge.currency,reason
      });
      await client.query("COMMIT");
      if(charge.status==="awaiting_payment"&&charge.checkout_url)existingCheckout=charge.checkout_url;
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Penalty checkout preparation failed",error.message);
      return json({error:"penalty_prepare_failed",message:"The penalty could not be prepared. No payment should be made."},503,origin);
    }finally{client.release();}
    if(existingCheckout){
      return json({ok:true,status:"awaiting_payment",checkoutUrl:existingCheckout,reused:true,chargeId:charge.id,amountCents:Number(charge.amount_cents),currency:charge.currency},200,origin);
    }
    try{
      const session=await createChargeCheckout(charge,{occurrence_id:occurrenceId,issued_by:user.id},targetPool,targetShardId);
      return json({ok:true,status:"awaiting_payment",checkoutUrl:session.url,chargeId:charge.id,reused:false,amountCents:Number(charge.amount_cents),currency:charge.currency},201,origin);
    }catch(error){
      await targetPool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});
      return json({error:error.code||"stripe_checkout_failed",message:"The occurrence remains unresolved because secure payment could not be created."},502,origin);
    }
  }

  async function retryPenaltyCheckout(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    if(!stripeReady())return json({error:"stripe_not_configured",message:"Secure penalty checkout is unavailable. No new payment was started."},503,origin);
    const body=await bodyOf(req),chargeId=typeof body.chargeId==="string"?body.chargeId:"";
    if(!UUID.test(chargeId))return json({error:"invalid_penalty_charge",message:"Choose a valid penalty charge."},400,origin);
    const ownerResult=await pool.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",[user.id]);
    const owner=ownerResult.rows[0]?.owner_user_id||user.id;
    const client=await pool.connect();let charge=null,existingCheckout=null;
    try{
      await client.query("BEGIN");
      const result=await client.query(
        "SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,related_occurrence_id,checkout_url,checkout_session_id,metadata FROM public.account_charges WHERE id=$1 AND owner_user_id=$2 AND charge_type='penalty' FOR UPDATE",
        [chargeId,owner]
      );
      const current=result.rows[0];
      if(!current){
        await client.query("ROLLBACK");
        return json({error:"penalty_charge_not_found",message:"This penalty charge is not available for this account."},404,origin);
      }
      const occurrenceResult=await client.query(
        "SELECT id,status FROM public.account_occurrences WHERE id=$1 AND owner_user_id=$2 FOR UPDATE",
        [current.related_occurrence_id,owner]
      );
      if(!occurrenceResult.rowCount||occurrenceResult.rows[0].status!=="penalty_pending"){
        await client.query("ROLLBACK");
        return json({error:"penalty_not_pending",message:"This penalty is no longer awaiting payment."},409,origin);
      }
      if(!["draft","awaiting_payment","failed","cancelled"].includes(current.status)){
        await client.query("ROLLBACK");
        return json({error:"penalty_not_retryable",message:"This charge is already paid or requires administrator review."},409,origin);
      }
      const policyId=typeof current.metadata?.policyId==="string"?current.metadata.policyId:"";
      const policyResult=await client.query(
        "SELECT id,version,policy_document_url,currency FROM public.commercial_policies WHERE id=$1 AND policy_code='simultaneous_use_penalty' LIMIT 1 FOR SHARE",
        [policyId]
      );
      const policy=policyResult.rows[0];
      if(!policy||!policy.policy_document_url||policy.version!==current.metadata?.policyVersion||
        policy.policy_document_url!==current.metadata?.policyDocumentUrl||policy.currency!==current.currency||
        Number(current.amount_cents)<100||Number(current.metadata?.monthlyPlanPriceCents)!==Number(current.amount_cents)){
        await client.query("ROLLBACK");
        return json({error:"penalty_policy_unavailable",message:"The approved penalty policy or original monthly amount could not be verified. No payment was started."},409,origin);
      }
      if(current.status==="awaiting_payment"&&current.checkout_url){
        charge=current;existingCheckout=current.checkout_url;
      }else if(["failed","cancelled"].includes(current.status)){
        const previousAttempt=Math.max(1,Number(current.metadata?.checkoutAttempt||1));
        const nextAttempt=previousAttempt+(current.checkout_session_id?1:0);
        const updated=await client.query(
          "UPDATE public.account_charges SET status='draft',checkout_url=NULL,checkout_session_id=NULL,metadata=metadata||$2::jsonb,updated_at=NOW() WHERE id=$1 AND status IN ('failed','cancelled') RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,related_occurrence_id,checkout_url,checkout_session_id,metadata",
          [current.id,JSON.stringify({checkoutAttempt:nextAttempt})]
        );
        charge=updated.rows[0]||null;
        if(!charge)throw Object.assign(new Error("The penalty charge changed while retrying."),{code:"penalty_retry_conflict"});
      }else{
        charge=current;
      }
      await client.query("COMMIT");
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Penalty payment retry preparation failed",error.message);
      return json({error:error.code||"penalty_retry_failed",message:"The penalty payment could not be prepared. No new charge was created."},503,origin);
    }finally{client.release();}
    if(existingCheckout){
      return json({ok:true,status:"awaiting_payment",checkoutUrl:existingCheckout,reused:true,chargeId:charge.id,amountCents:Number(charge.amount_cents),currency:charge.currency},200,origin);
    }
    try{
      const session=await createChargeCheckout(charge,{occurrence_id:charge.related_occurrence_id,issued_by:user.id},pool,currentShardId());
      return json({ok:true,status:"awaiting_payment",checkoutUrl:session.url,reused:false,chargeId:charge.id,amountCents:Number(charge.amount_cents),currency:charge.currency},201,origin);
    }catch(error){
      await pool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'",[charge.id]).catch(()=>{});
      return json({error:error.code||"stripe_checkout_failed",message:"The secure checkout could not be created. The existing penalty remains unresolved."},502,origin);
    }
  }

  async function acknowledgeWarning(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),id=typeof body.warningId==="string"?body.warningId:"";
    if(!UUID.test(id))return json({error:"invalid_warning"},400,origin);
    const r=await pool.query("UPDATE public.account_warnings w SET state='acknowledged',acknowledged_at=NOW() FROM public.account_memberships m WHERE w.id=$1 AND w.state='issued' AND (w.owner_user_id=$2 OR (m.member_user_id=$2 AND m.owner_user_id=w.owner_user_id AND m.status='active')) RETURNING w.id,w.warning_level,w.state,w.acknowledged_at",[id,user.id]);
    if(!r.rowCount)return json({error:"warning_not_available"},404,origin);
    return json({ok:true,warning:r.rows[0]},200,origin);
  }

  function proposalLines(value){
    return String(value||"").replace(/\r/g,"").split("\n").map(line=>line.trim()).filter(Boolean);
  }

  async function submitOccurrenceContest(req,origin){
    const user=await signedIn(req,origin);if(user.response)return user.response;
    const membership=await pool.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",[user.id]);
    const principalOwner=membership.rows[0]?.owner_user_id||user.id;
    const body=await bodyOf(req),occurrenceId=typeof body.occurrenceId==="string"?body.occurrenceId:"";
    const reason=typeof body.reason==="string"?body.reason.trim():"";
    if(!UUID.test(occurrenceId)||reason.length<10||reason.length>3000)
      return json({error:"invalid_contest",message:"Choose an occurrence and provide a reason between 10 and 3,000 characters."},400,origin);
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const saved=await client.query(
        "INSERT INTO public.account_occurrence_contests(occurrence_id,owner_user_id,submitted_by_user_id,reason) " +
        "SELECT o.id,o.owner_user_id,$3,$4 FROM public.account_occurrences o " +
        "WHERE o.id=$1 AND o.owner_user_id=ANY($2::uuid[]) AND o.status<>'void' " +
        "ON CONFLICT DO NOTHING RETURNING id,occurrence_id,owner_user_id,status,review_stage,available_to_admin_at,submitted_at",
        [occurrenceId,[user.id,principalOwner],user.id,reason]);
      if(!saved.rowCount){
        await client.query("ROLLBACK");
        return json({error:"contest_unavailable",message:"This occurrence cannot be contested or already has a pending contest."},409,origin);
      }
      const contest=saved.rows[0];
      await client.query(
        "INSERT INTO public.account_contest_decision_events(contest_id,actor_type,event_type,actor_user_id,reason,details) VALUES($1,'customer','submitted',$2,$3,$4::jsonb)",
        [contest.id,user.id,reason,JSON.stringify({submittedByUserId:user.id,accountOwnerId:contest.owner_user_id})]);
      await client.query("COMMIT");
      return json({ok:true,contest},201,origin);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Occurrence contest submission failed",error.message);
      return json({error:"contest_submit_failed",message:"The contest could not be saved safely. No enforcement decision was changed."},503,origin);
    }finally{client.release();}
  }

  async function reviewContest(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),contestId=typeof body.contestId==="string"?body.contestId:"";
    const targetShardId=typeof body.shardId==="string"?body.shardId:currentShardId();
    const targetPool=accountPools?.[targetShardId]||(targetShardId===currentShardId()?pool:null);
    const rawDecision=String(body.decision||"");
    const decision=rawDecision==="support_customer"||rawDecision==="accepted"?"support_customer":
      rawDecision==="reject_customer"||rawDecision==="rejected"?"reject_customer":"";
    const proposal=typeof body.proposal==="string"?body.proposal.trim():typeof body.note==="string"?body.note.trim():"";
    const lines=proposalLines(proposal);
    const digest=createHash("sha256").update(proposal).digest("hex");
    if(!targetPool||!UUID.test(contestId)||!decision||proposal.length<100||proposal.length>12000||lines.length<10)
      return json({error:"invalid_contest_review",message:"A valid contest, shard and reasoned written opinion of at least ten non-empty lines are required."},400,origin);
    const client=await targetPool.connect();
    let savedContest=null;
    try{
      await client.query("BEGIN");
      const saved=await client.query(
        "SELECT c.id,c.occurrence_id,c.owner_user_id,c.status,c.review_stage,c.available_to_admin_at,o.source_session_event_id " +
        "FROM public.account_occurrence_contests c JOIN public.account_occurrences o ON o.id=c.occurrence_id AND o.owner_user_id=c.owner_user_id " +
        "WHERE c.id=$1 FOR UPDATE OF c,o",[contestId]);
      const contest=saved.rows[0];
      if(!contest||contest.status!=="pending"||contest.review_stage!=="awaiting_admin"||
         new Date(contest.available_to_admin_at).getTime()>Date.now()){
        await client.query("ROLLBACK");
        return json({error:"contest_not_reviewable",message:"This contest is not yet available for administrator review or has already moved to another stage."},409,origin);
      }
      const reviewerId=targetShardId===(user.shardId||currentShardId())?user.id:null;
      if(decision==="reject_customer"){
        await client.query(
          "UPDATE public.account_occurrence_contests SET status='rejected',review_stage='completed',admin_decision='reject_customer',resolution_note=$2,reviewed_by=$3,reviewer_shard_id=$4,reviewed_at=NOW(),admin_proposed_at=NOW() WHERE id=$1",
          [contestId,proposal,reviewerId,user.shardId||currentShardId()]);
        await client.query(
          "INSERT INTO public.account_contest_decision_events(contest_id,actor_type,event_type,actor_user_id,reason,evidence_digest,details) VALUES($1,'administrator','admin_rejected',$2,$3,$4,$5::jsonb)",
          [contestId,user.id,proposal,digest,JSON.stringify({shardId:targetShardId,lines:lines.length})]);
        savedContest={id:contestId,status:"rejected",reviewStage:"completed",adminDecision:decision};
      }else{
        if(!proposal.includes(contest.occurrence_id)||!contest.source_session_event_id||
           !proposal.includes(contest.source_session_event_id)){
          await client.query("ROLLBACK");
          return json({error:"proposal_missing_evidence_references",message:"The opinion must cite the exact occurrence ID and source event ID shown in the case file."},400,origin);
        }
        await client.query(
          "UPDATE public.account_occurrence_contests SET review_stage='awaiting_obsidian',admin_decision='support_customer',admin_proposal=$2,admin_proposal_digest=$3,admin_proposed_at=NOW(),obsidian_review_after=NOW()+INTERVAL '90 seconds',reviewed_by=$4,reviewer_shard_id=$5,reviewed_at=NOW() WHERE id=$1",
          [contestId,proposal,digest,reviewerId,user.shardId||currentShardId()]);
        await client.query(
          "INSERT INTO public.account_contest_decision_events(contest_id,actor_type,event_type,actor_user_id,reason,evidence_digest,details) VALUES($1,'administrator','admin_proposed',$2,$3,$4,$5::jsonb)",
          [contestId,user.id,proposal,digest,JSON.stringify({shardId:targetShardId,lines:lines.length,occurrenceId:contest.occurrence_id,sourceEventId:contest.source_session_event_id})]);
        savedContest={id:contestId,status:"pending",reviewStage:"awaiting_obsidian",adminDecision:decision,obsidianReviewAfter:new Date(Date.now()+90000).toISOString()};
      }
      await recordCommercialAudit(client,reviewerId,"commercial_contest_"+decision,"account_occurrence_contest",contestId,{
        adminUserId:user.id,adminShardId:user.shardId||currentShardId(),occurrenceId:contest.occurrence_id,
        decision,opinionDigest:digest,nonEmptyLines:lines.length
      });
      await client.query("COMMIT");
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      console.error("Occurrence contest proposal failed",error.message);
      return json({error:"contest_review_failed",message:"The administrator opinion could not be saved safely. The customer's contest remains pending."},503,origin);
    }finally{client.release();}
    let auditRecorded=true;
    try{
      await directoryPool.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,$2,'occurrence_contest',$3,$4,$5::jsonb,$6::jsonb,'success',$7)",
        [user.id,"contest_"+decision,contestId,"Reasoned administrator opinion submitted",
          JSON.stringify({status:"pending",stage:"awaiting_admin",shardId:targetShardId}),
          JSON.stringify(savedContest),origin]);
    }catch{auditRecorded=false;}
    return json({ok:true,contest:savedContest,finalDecision:decision==="reject_customer"?"administrator_rejected":"pending_obsidian_judgment",auditRecorded},200,origin);
  }

  async function adjudicatePendingContests(limit=15){
    const summary={processed:0,accepted:0,rejected:0,deferred:0,shards:{}};
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]];
    for(const [shardId,database] of targets){
      const shardSummary={processed:0,accepted:0,rejected:0,deferred:0};
      const client=await database.connect();
      try{
        for(let index=0;index<Math.max(1,Math.min(50,Number(limit)||15));index++){
          await client.query("BEGIN");
          const queued=await client.query(
            "SELECT id,occurrence_id,owner_user_id,submitted_by_user_id,reason,admin_proposal,admin_proposal_digest " +
            "FROM public.account_occurrence_contests WHERE status='pending' AND review_stage='awaiting_obsidian' " +
            "AND obsidian_review_after<=NOW() ORDER BY obsidian_review_after,submitted_at " +
            "FOR UPDATE SKIP LOCKED LIMIT 1");
          const contest=queued.rows[0];
          if(!contest){await client.query("ROLLBACK");break;}
          try{
            const occurrenceResult=await client.query(
              "SELECT id,owner_user_id,related_user_id,occurrence_number,occurrence_type,status,detected_at,context,source_session_event_id,policy_version " +
              "FROM public.account_occurrences WHERE id=$1 AND owner_user_id=$2 FOR UPDATE",
              [contest.occurrence_id,contest.owner_user_id]);
            const occurrence=occurrenceResult.rows[0]||null;
            const lines=proposalLines(contest.admin_proposal);
            const digest=createHash("sha256").update(String(contest.admin_proposal||"")).digest("hex");
            const proposalValid=Boolean(
              occurrence&&contest.admin_proposal_digest===digest&&
              String(contest.admin_proposal||"").length>=100&&lines.length>=10&&
              contest.admin_proposal.includes(occurrence.id)&&
              occurrence.source_session_event_id&&contest.admin_proposal.includes(occurrence.source_session_event_id)
            );
            const eventResult=occurrence?.source_session_event_id?await client.query(
              "SELECT id,owner_user_id,user_id,event_type,review_status,signal_fingerprint,context,created_at " +
              "FROM public.account_session_events WHERE id=$1 AND owner_user_id=$2 FOR SHARE",
              [occurrence.source_session_event_id,contest.owner_user_id]):{rows:[]};
            const sourceEvent=eventResult.rows[0]||null;
            const historyResult=occurrence?await client.query(
              "SELECT o.id,o.occurrence_number,o.status,o.detected_at,o.source_session_event_id,o.context,w.warning_level,w.state AS warning_state " +
              "FROM public.account_occurrences o LEFT JOIN public.account_warnings w ON w.occurrence_id=o.id " +
              "WHERE o.owner_user_id=$1 AND o.related_user_id=$2 AND o.status<>'void' ORDER BY o.occurrence_number",
              [contest.owner_user_id,occurrence.related_user_id]):{rows:[]};
            const history=historyResult.rows;
            const stage=Number(occurrence?.occurrence_number||0);
            const chainValid=Boolean(occurrence&&stage>=1&&history.length>=stage&&
              history.slice(0,stage).every((row,index)=>Number(row.occurrence_number)===index+1&&row.source_session_event_id));
            const warningsValid=stage<=1||Array.from({length:stage-1},(_,index)=>index+1).every(level=>history.some(row=>Number(row.occurrence_number)===level&&Number(row.warning_level)===level&&row.warning_state!=="withdrawn"));
            let intervalsValid=history.length>=stage;
            if(intervalsValid&&stage>=2){
              const configResult=await client.query("SELECT stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds FROM public.commercial_enforcement_config WHERE config_key='default' AND effective_at<=NOW() LIMIT 1");
              const config=configResult.rows[0];
              intervalsValid=Boolean(config)&&history.slice(1,stage).every((row,index)=>{
                const gap=Number(config["stage_"+(index+2)+"_gap_seconds"]);
                const prior=Date.parse(history[index].detected_at||"");
                const current=Date.parse(row.detected_at||"");
                return Number.isSafeInteger(gap)&&gap>0&&Number.isFinite(prior)&&Number.isFinite(current)&&current>=prior+gap*1000;
              });
            }
            const membership=occurrence?await client.query(
              "SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",
              [contest.owner_user_id]):{rows:[]};
            const dependentGuest=membership.rowCount>0;
            const allEvents=occurrence?await client.query(
              "SELECT id,event_type,review_status,signal_fingerprint,context,created_at FROM public.account_session_events " +
              "WHERE owner_user_id=$1 AND event_type IN ('concurrent_write_detected','account_handoff_suspected') " +
              "AND review_status='confirmed' ORDER BY created_at DESC LIMIT 20",
              [contest.owner_user_id]):{rows:[]};
            const sessionIds=[...new Set(allEvents.rows.flatMap(row=>[
              row.context?.activeSessionId,row.context?.requestingSessionId,
              ...(Array.isArray(row.context?.sessionIds)?row.context.sessionIds:[])
            ]).filter(value=>UUID.test(String(value||""))))];
            const sessionResult=sessionIds.length?await client.query(
              "SELECT id,device_key_hash,user_agent_hash FROM public.sessions WHERE user_id=$1 AND id=ANY($2::uuid[])",
              [contest.owner_user_id,sessionIds]):{rows:[]};
            const deviceSet=new Set(sessionResult.rows.map(row=>row.device_key_hash).filter(Boolean));
            const agentSet=new Set(sessionResult.rows.map(row=>row.user_agent_hash).filter(Boolean));
            const pairEvents=allEvents.rows.filter(row=>{
              if(row.event_type==="account_handoff_suspected"){
                return row.context?.sequentialPattern===true&&Number(row.context?.transitionCount)>=4&&Number(row.context?.deviceCount)>=5;
              }
              const a=sessionResult.rows.find(item=>item.id===row.context?.activeSessionId);
              const b=sessionResult.rows.find(item=>item.id===row.context?.requestingSessionId);
              return Boolean(a&&b&&a.id!==b.id&&a.device_key_hash&&b.device_key_hash&&
                a.device_key_hash!==b.device_key_hash);
            });
            const evidenceHistoryValid=Boolean(sourceEvent&&sourceEvent.review_status==="confirmed"&&
              sourceEvent.owner_user_id===occurrence?.owner_user_id&&sourceEvent.user_id===occurrence?.related_user_id&&
              sourceEvent.signal_fingerprint&&
              (sourceEvent.event_type==="account_handoff_suspected"
                ?sourceEvent.context?.sequentialPattern===true
                :sourceEvent.event_type==="concurrent_write_detected"&&
                  sourceEvent.context?.activeSessionId&&sourceEvent.context?.requestingSessionId&&
                  sourceEvent.context?.activeOperationId!==sourceEvent.context?.operationId));
            const corroborationRequired=Math.min(3,Math.max(1,stage));
            const independentSignals=allEvents.rows.length>=corroborationRequired&&
              pairEvents.length>=corroborationRequired&&deviceSet.size>=2;
            let penaltyValid=true,chargePaidForOccurrence=false;
            if(stage>=4&&!dependentGuest){
              const [policy,charge,plan]=await Promise.all([
                client.query("SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1"),
                client.query("SELECT id,status,amount_cents,currency,metadata FROM public.account_charges WHERE related_occurrence_id=$1 AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1",[occurrence.id]),
                client.query("SELECT s.price_cents,s.currency FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1",[contest.owner_user_id])
              ]);
              chargePaidForOccurrence=charge.rowCount&&charge.rows[0].status==="paid";
              penaltyValid=Boolean(policy.rowCount&&charge.rowCount&&plan.rowCount&&
                Number(charge.rows[0].amount_cents)===Number(plan.rows[0].price_cents)&&
                charge.rows[0].currency===plan.rows[0].currency&&
                Number(charge.rows[0].metadata?.monthlyPlanPriceCents)===Number(plan.rows[0].price_cents)&&
                policy.rows[0].currency===plan.rows[0].currency&&
                ["draft","awaiting_payment","failed","paid"].includes(charge.rows[0].status));
            }
            const restrictions=occurrence?await client.query(
              "SELECT restriction_type,state,applied_at,expires_at FROM public.account_access_restrictions WHERE source_occurrence_id=$1",
              [occurrence.id]):{rows:[]};
            const restrictionValid=stage===2
              ?restrictions.rows.some(row=>row.restriction_type==="temporary_24h"&&row.applied_at)
              :stage>=4?restrictions.rows.some(row=>(dependentGuest?row.restriction_type==="family_guest_review":row.restriction_type==="penalty_pending")&&
                (row.state==="active"||(row.state==="lifted"&&row.restriction_type==="penalty_pending"&&chargePaidForOccurrence)))
              :true;
            const sessionEnforcement=occurrence?.context?.sessionEnforcement||null;
            const sessionRevocationValid=stage<3||Boolean(sessionEnforcement&&
              (Number(sessionEnforcement.activeSessionCount)<=1||Number(sessionEnforcement.revokedSessionCount)>=1));
            const supported=proposalValid&&chainValid&&warningsValid&&intervalsValid&&evidenceHistoryValid&&independentSignals&&penaltyValid&&restrictionValid&&sessionRevocationValid;
            const decision=supported?"rejected":"accepted";
            const note=supported
              ?"The independent review verified the cited occurrence and source event, the published stage intervals, the required warning sequence, repeated distinct-device server evidence, the applicable plan-priced policy, the required restriction and the stage-three session action. The customer's contest is not supported by the protected record."
              :"The independent review could not establish every required element of a repeated account-sharing pattern from the protected record. The customer's contest is accepted and the occurrence is withdrawn.";
            if(decision==="accepted"){
              await client.query(
                "UPDATE public.account_occurrences SET status='void',resolved_at=NOW(),review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Obsidian accepted contest: '||$2),2000) WHERE id=$1 AND owner_user_id=$3",
                [occurrence.id,note,contest.owner_user_id]);
              await client.query("UPDATE public.account_warnings SET state='withdrawn' WHERE occurrence_id=$1 AND state IN ('issued','acknowledged')",[occurrence.id]);
              await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND state='active'",[occurrence.id]);
              await client.query(
                "UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('contestOutcome','accepted','contestResolution',$2) WHERE related_occurrence_id=$1 AND charge_type='penalty' AND status IN ('draft','awaiting_payment','failed')",
                [occurrence.id,note]);
              await client.query(
                "UPDATE public.account_charges SET status='manual_review',updated_at=NOW(),metadata=metadata||jsonb_build_object('contestOutcome','accepted','refundReviewRequired',true,'contestResolution',$2) WHERE related_occurrence_id=$1 AND charge_type='penalty' AND status='paid'",
                [occurrence.id,note]);
            }
            await client.query(
              "UPDATE public.account_occurrence_contests SET status=$2,review_stage='completed',obsidian_decision=$2,obsidian_note=$3,obsidian_reviewed_at=NOW(),resolution_note=$3 WHERE id=$1 AND status='pending' AND review_stage='awaiting_obsidian'",
              [contest.id,decision,note]);
            await client.query(
              "INSERT INTO public.account_contest_decision_events(contest_id,actor_type,event_type,reason,evidence_digest,details) VALUES($1,'obsidian',$2,$3,$4,$5::jsonb)",
              [contest.id,decision==="accepted"?"obsidian_accepted":"obsidian_rejected",note,digest,JSON.stringify({
                occurrenceId:occurrence?.id||null,sourceEventId:occurrence?.source_session_event_id||null,
                proposalValid,chainValid,warningsValid,intervalsValid,evidenceHistoryValid,independentSignals,sessionRevocationValid,
                corroboratingEvents:allEvents.rows.length,corroboratingSessionPairs:pairEvents.length,
                distinctDeviceIdentifiers:deviceSet.size,distinctBrowserFingerprints:agentSet.size,
                penaltyValid,restrictionValid,chargePaidForOccurrence,dependentGuest
              })]);
            await recordCommercialAudit(client,null,"obsidian_contest_"+decision,"account_occurrence_contest",contest.id,{
              occurrenceId:occurrence?.id||null,decision,note,
              evidence:{proposalValid,chainValid,warningsValid,evidenceHistoryValid,independentSignals,penaltyValid,restrictionValid}
            });
            await client.query("COMMIT");
            shardSummary.processed+=1;shardSummary[decision]+=1;
            summary.processed+=1;summary[decision]+=1;
          }catch(error){
            await client.query("ROLLBACK").catch(()=>{});
            shardSummary.deferred+=1;summary.deferred+=1;
            console.error("Obsidian contest adjudication deferred",error.code||error.name||"adjudication_error");
          }
        }
      }finally{client.release();}
      summary.shards[shardId]=shardSummary;
    }
    return summary;
  }


  async function detectConcurrentSessionSignals(limit=100){
    const summary={examined:0,recorded:0,shards:{}};
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]];
    for(const [shardId,database] of targets){
      const shardSummary={examined:0,recorded:0};
      const candidates=await database.query(
        "SELECT s.user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id "+
        "WHERE u.role<>'admin' AND s.revoked_at IS NULL AND s.expires_at>NOW() "+
        "AND s.last_seen_at>NOW()-INTERVAL '7 minutes' AND s.device_key_hash IS NOT NULL "+
        "GROUP BY s.user_id HAVING COUNT(DISTINCT s.device_key_hash)>=2 "+
        "AND COUNT(DISTINCT COALESCE(s.user_agent_hash,''))>=1 "+
        "ORDER BY MAX(s.last_seen_at) DESC LIMIT $1",
        [Math.max(1,Math.min(500,Number(limit)||100))]);
      for(const candidate of candidates.rows){
        shardSummary.examined+=1;summary.examined+=1;
        const active=await database.query(
          "SELECT id,created_at,last_seen_at,device_key_hash,user_agent_hash FROM public.sessions "+
          "WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>NOW() "+
          "AND last_seen_at>NOW()-INTERVAL '7 minutes' AND device_key_hash IS NOT NULL "+
          "ORDER BY last_seen_at DESC,created_at DESC LIMIT 12",
          [candidate.user_id]);
        const rows=active.rows;
        if(rows.length<2)continue;
        const devices=new Set(rows.map(row=>row.device_key_hash).filter(Boolean));
        const browsers=new Set(rows.map(row=>row.user_agent_hash).filter(Boolean));
        if(devices.size<2||browsers.size<1)continue;
        let pair=null;
        for(let a=0;a<rows.length&&!pair;a++){
          for(let b=a+1;b<rows.length;b++){
            if(rows[a].device_key_hash!==rows[b].device_key_hash){
              pair=[rows[b],rows[a]];
              break;
            }
          }
        }
        if(!pair)continue;
        const progress=await database.query(
          "SELECT COUNT(*)::int AS total FROM public.account_occurrences "+
          "WHERE owner_user_id=$1 AND related_user_id=$1 AND status<>'void'",
          [candidate.user_id]);
        const nextStage=Math.min(4,Number(progress.rows[0]?.total||0)+1);
        const activeSessionId=String(pair[0].id);
        const requestingSessionId=String(pair[1].id);
        const pairIds=[activeSessionId,requestingSessionId].sort();
        const fingerprint=createHash("sha256").update(
          String(candidate.user_id)+"|stage:"+nextStage+"|"+pairIds.join("|")
        ).digest("hex");
        const context={
          confidence:"repeated_overlapping_authenticated_sessions",
          activeSessionId,requestingSessionId,
          sessionIds:rows.map(row=>String(row.id)).sort(),
          distinctDeviceCount:devices.size,
          distinctBrowserCount:browsers.size,
          overlapWindowSeconds:420,
          deviceEvidence:{
            distinctDevices:true,
            distinctBrowsers:browsers.size>1,
            activeDeviceKeyHash:pair[0].device_key_hash,
            requestingDeviceKeyHash:pair[1].device_key_hash,
            activeBrowserHash:pair[0].user_agent_hash||null,
            requestingBrowserHash:pair[1].user_agent_hash||null
          },
          observedAt:new Date().toISOString(),
          explanation:"Multiple distinct authenticated device sessions were active and recently used within the same observation window. This is a candidate signal only; one person may legitimately use multiple devices, so administrator review and corroboration are required."
        };
        const saved=await database.query(
          "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,signal_fingerprint,last_seen_at,signal_count,review_status) "+
          "VALUES($1,$1,$2,'concurrent_use_detected',$3::jsonb,$4,NOW(),1,'pending') "+
          "ON CONFLICT(owner_user_id,signal_fingerprint) WHERE event_type='concurrent_use_detected' AND signal_fingerprint IS NOT NULL "+
          "DO UPDATE SET last_seen_at=NOW(),signal_count=public.account_session_events.signal_count+1,"+
          "context=EXCLUDED.context||jsonb_build_object('overlapSampleCount',public.account_session_events.signal_count+1) "+
          "WHERE public.account_session_events.review_status='pending' "+
          "AND public.account_session_events.last_seen_at<NOW()-INTERVAL '45 seconds' "+
          "RETURNING id,signal_count",
          [candidate.user_id,requestingSessionId,JSON.stringify({...context,overlapSampleCount:1}),fingerprint]);
        if(saved.rowCount){shardSummary.recorded+=1;summary.recorded+=1;}
      }
      summary.shards[shardId]=shardSummary;
    }
    return summary;
  }

  async function detectSequentialHandoffSignals(limit=100){
    const summary={examined:0,recorded:0,shards:{}};
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]];
    for(const [shardId,database] of targets){
      const shardSummary={examined:0,recorded:0};
      const candidates=await database.query(
        "SELECT DISTINCT s.user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id " +
        "WHERE u.role<>'admin' AND s.created_at>NOW()-INTERVAL '7 days' AND s.device_key_hash IS NOT NULL " +
        "ORDER BY s.user_id LIMIT $1",[Math.max(1,Math.min(500,Number(limit)||100))]);
      for(const candidate of candidates.rows){
        shardSummary.examined+=1;summary.examined+=1;
        const sessions=await database.query(
          "SELECT id,created_at,revoked_at,device_key_hash,user_agent_hash FROM public.sessions " +
          "WHERE user_id=$1 AND created_at>NOW()-INTERVAL '7 days' AND device_key_hash IS NOT NULL " +
          "ORDER BY created_at ASC LIMIT 30",[candidate.user_id]);
        const rows=sessions.rows;
        if(rows.length<5)continue;
        const devices=new Set(rows.map(row=>row.device_key_hash).filter(Boolean));
        const agents=new Set(rows.map(row=>row.user_agent_hash).filter(Boolean));
        let transitions=0;
        const transitionSessionIds=[];
        for(let index=1;index<rows.length;index++){
          const prior=rows[index-1],next=rows[index];
          const revoked=prior.revoked_at?new Date(prior.revoked_at).getTime():NaN;
          const created=new Date(next.created_at).getTime();
          if(prior.device_key_hash!==next.device_key_hash&&Number.isFinite(revoked)&&
             revoked>=created-10*60*1000&&revoked<=created+30*60*1000){
            transitions+=1;transitionSessionIds.push(String(prior.id),String(next.id));
          }
        }
        if(devices.size<5||agents.size<3||transitions<4)continue;
        const evidenceSessionIds=[...new Set(transitionSessionIds)].sort();
        const fingerprint=createHash("sha256").update(candidate.user_id+"|"+evidenceSessionIds.join("|")).digest("hex");
        const context={
          sequentialPattern:true,transitionCount:transitions,deviceCount:devices.size,browserCount:agents.size,
          sessionIds:evidenceSessionIds,
          observedWindow:"7 days",
          explanation:"Five or more distinct pseudonymous device identifiers and repeated logout/login hand-offs were observed. This is a review signal only; it is not proof of different people."
        };
        const saved=await database.query(
          "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,signal_fingerprint,last_seen_at,signal_count,review_status) " +
          "VALUES($1,$1,$2,'account_handoff_suspected',$3::jsonb,$4,NOW(),1,'pending') " +
          "ON CONFLICT(owner_user_id,signal_fingerprint) WHERE event_type='account_handoff_suspected' AND signal_fingerprint IS NOT NULL " +
          "DO UPDATE SET last_seen_at=NOW(),signal_count=public.account_session_events.signal_count+1,context=EXCLUDED.context " +
          "RETURNING id",
          [candidate.user_id,evidenceSessionIds.at(-1),JSON.stringify(context),fingerprint]);
        if(saved.rowCount){shardSummary.recorded+=1;summary.recorded+=1;}
      }
      summary.shards[shardId]=shardSummary;
    }
    return summary;
  }



  async function voidOccurrence(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),occurrenceId=typeof body.occurrenceId==="string"?body.occurrenceId:"";
    const targetShardId=typeof body.shardId==="string"?body.shardId:(user.shardId||currentShardId());
    const targetPool=accountPools?.[targetShardId]||(targetShardId===currentShardId()?pool:null);
    const reason=typeof body.reason==="string"?body.reason.trim().slice(0,1000):"";
    if(!targetPool||!UUID.test(occurrenceId)||reason.length<8)return json({error:"invalid_occurrence_void",message:"Choose a valid occurrence and shard and provide an administrative reason of at least eight characters."},400,origin);
    const client=await targetPool.connect();let checkoutSessionId=null,chargeStatus=null,refundReviewRequired=false;
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT id,owner_user_id,status,occurrence_type FROM public.account_occurrences WHERE id=$1 AND occurrence_type IN ('simultaneous_profile_use','sequential_account_handoff') FOR UPDATE",[occurrenceId]);
      const occurrence=found.rows[0];
      if(!occurrence){await client.query("ROLLBACK");return json({error:"occurrence_not_found"},404,origin);}
      if(occurrence.status==="void"){await client.query("ROLLBACK");return json({error:"occurrence_already_void"},409,origin);}
      const charges=await client.query("SELECT id,status,checkout_session_id FROM public.account_charges WHERE related_occurrence_id=$1 AND charge_type='penalty' ORDER BY created_at DESC FOR UPDATE",[occurrenceId]);
      for(const charge of charges.rows){
        if(charge.status==="paid"){
          refundReviewRequired=true;chargeStatus="manual_review";
          await client.query("UPDATE public.account_charges SET status='manual_review',updated_at=NOW(),metadata=metadata||jsonb_build_object('adminVoidReason',$2,'refundReviewRequired',true,'administrativelyVoidedAt',NOW()) WHERE id=$1 AND status='paid'",[charge.id,reason]);
        }else if(["draft","awaiting_payment","failed","cancelled"].includes(charge.status)){
          checkoutSessionId=checkoutSessionId||charge.checkout_session_id||null;
          chargeStatus="cancelled";
          await client.query("UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('adminVoidReason',$2,'administrativelyVoidedAt',NOW()) WHERE id=$1 AND status IN ('draft','awaiting_payment','failed','cancelled')",[charge.id,reason]);
        }
      }
      await client.query("UPDATE public.account_occurrences SET status='void',resolved_at=NOW(),reviewed_by=$2,review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Administrative cancellation: '||$3),2000),context=context||jsonb_build_object('administrativeVoidReason',$3,'administrativelyVoidedBy',$4) WHERE id=$1",
        [occurrenceId,targetShardId===(user.shardId||currentShardId())?user.id:null,reason,user.id]);
      await client.query("UPDATE public.account_warnings SET state='withdrawn' WHERE occurrence_id=$1 AND state IN ('issued','acknowledged')",[occurrenceId]);
      await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND state='active'",[occurrenceId]);
      await recordCommercialAudit(client,targetShardId===(user.shardId||currentShardId())?user.id:null,"commercial_occurrence_administratively_voided","account_occurrence",occurrenceId,{
        adminUserId:user.id,adminShardId:currentShardId(),reason,chargeStatus,refundReviewRequired
      });
      await client.query("COMMIT");
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});console.error("Administrative occurrence cancellation failed",error.message);
      return json({error:"occurrence_void_failed",message:"The occurrence and its consequences could not be updated safely."},503,origin);
    }finally{client.release();}
    let checkoutExpired=!checkoutSessionId;
    if(checkoutSessionId&&stripeReady()){
      try{
        const response=await stripeFetch(STRIPE+"/checkout/sessions/"+encodeURIComponent(checkoutSessionId)+"/expire",{
          method:"POST",headers:{Authorization:"Bearer "+STRIPE_SECRET_KEY,"Idempotency-Key":"southstabr-occurrence-void-"+occurrenceId}
        });
        const payload=await response.json().catch(()=>({}));
        checkoutExpired=response.ok&&payload.status==="expired";
      }catch{}
    }
    return json({ok:true,occurrenceId,status:"void",chargeStatus,checkoutExpired,refundReviewRequired,
      message:refundReviewRequired?"Occurrence voided and access restored. A previously paid penalty was moved to manual refund review; no automatic refund was issued.":"Occurrence voided, unpaid penalty checkout cancelled and active restrictions lifted."},200,origin);
  }

  async function publishEnforcementConfig(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req);
    const stage2=Number(body.stage2GapSeconds),stage3=Number(body.stage3GapSeconds),stage4=Number(body.stage4GapSeconds);
    const url=typeof body.documentUrl==="string"?body.documentUrl.trim():"";
    const effective=typeof body.effectiveAt==="string"?new Date(body.effectiveAt):null;
    const validUrl=(()=>{try{const parsed=new URL(url);return parsed.protocol==="https:"&&parsed.origin===SITE&&parsed.pathname!=="/";}catch{return false;}})();
    if(!Number.isSafeInteger(stage2)||stage2<=0||!Number.isSafeInteger(stage3)||stage3<=0||!Number.isSafeInteger(stage4)||stage4<=0||
       !validUrl||!effective||Number.isNaN(effective.getTime())||effective.getTime()<Date.now()-60000||body.legalApprovalConfirmed!==true)
      return json({error:"invalid_enforcement_config",message:"Publish three positive tolerance intervals, an official policy document, an effective date and explicit legal approval."},400,origin);
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]],clients=[],committed=[];
    try{
      for(const [shardId,database] of targets){
        const client=await database.connect();clients.push({shardId,database,client});await client.query("BEGIN");
        await client.query(
          "INSERT INTO public.commercial_enforcement_config(config_key,stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at,approved_by,updated_at) VALUES('default',$1,$2,$3,$4,$5,$6,NOW()) ON CONFLICT(config_key) DO UPDATE SET stage_2_gap_seconds=EXCLUDED.stage_2_gap_seconds,stage_3_gap_seconds=EXCLUDED.stage_3_gap_seconds,stage_4_gap_seconds=EXCLUDED.stage_4_gap_seconds,policy_document_url=EXCLUDED.policy_document_url,effective_at=EXCLUDED.effective_at,approved_by=EXCLUDED.approved_by,updated_at=NOW()",
          [stage2,stage3,stage4,url,effective.toISOString(),shardId===currentShardId()?user.id:null]);
        await recordCommercialAudit(client,shardId===currentShardId()?user.id:null,"commercial_enforcement_config_published","commercial_enforcement_config",null,{
          adminUserId:user.id,adminShardId:currentShardId(),stage2GapSeconds:stage2,stage3GapSeconds:stage3,stage4GapSeconds:stage4,documentUrl:url,effectiveAt:effective.toISOString()
        });
      }
      for(const entry of clients){await entry.client.query("COMMIT");committed.push(entry.shardId);}
      return json({ok:true,config:{stage2GapSeconds:stage2,stage3GapSeconds:stage3,stage4GapSeconds:stage4,documentUrl:url,effectiveAt:effective.toISOString()},shards:committed},201,origin);
    }catch(error){
      for(const entry of clients)if(!committed.includes(entry.shardId))await entry.client.query("ROLLBACK").catch(()=>{});
      if(committed.length)await Promise.all(committed.map(shardId=>(accountPools?.[shardId]||pool).query("UPDATE public.commercial_enforcement_config SET effective_at=NULL,updated_at=NOW() WHERE config_key='default'").catch(()=>{})));
      return json({error:"enforcement_config_publish_failed",message:"The tolerance intervals were not safely published across every account shard."},503,origin);
    }finally{for(const entry of clients)entry.client.release();}
  }

  async function publishPolicy(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),code=["plan_change_fee","simultaneous_use_penalty"].includes(body.policyCode)?body.policyCode:"";
    const version=typeof body.version==="string"?body.version.trim().slice(0,80):"";
    const url=typeof body.documentUrl==="string"?body.documentUrl.trim():"",effective=typeof body.effectiveAt==="string"?new Date(body.effectiveAt):null;
    const validUrl=(()=>{try{const parsed=new URL(url);return parsed.protocol==="https:"&&parsed.origin===SITE&&parsed.pathname!=="/";}catch{return false;}})();
    if(!code||!version||!validUrl||!effective||Number.isNaN(effective.getTime())||effective.getTime()<Date.now()-60000||body.legalApprovalConfirmed!==true)
      return json({error:"invalid_policy",message:"Confirm legal approval and provide a version, published official policy URL and valid effective date. Amounts are calculated from the applicable monthly plan."},400,origin);
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]];
    const clients=[],committed=[],policyId=randomUUID();
    try{
      for(const [shardId,database] of targets){
        const client=await database.connect();clients.push({shardId,database,client});
        await client.query("BEGIN");
        const duplicate=await client.query("SELECT id FROM public.commercial_policies WHERE policy_code=$1 AND version=$2 LIMIT 1",[code,version]);
        if(duplicate.rowCount)throw Object.assign(new Error("A policy with this version already exists."),{code:"policy_version_conflict"});
        await client.query("UPDATE public.commercial_policies SET enabled=FALSE,updated_at=NOW() WHERE policy_code=$1 AND enabled=TRUE",[code]);
        await client.query("INSERT INTO public.commercial_policies(id,policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at,created_by) VALUES($1,$2,$3,NULL,'BRL',TRUE,$4,NOW(),$5,$6)",
          [policyId,code,version,url,effective.toISOString(),shardId===currentShardId()?user.id:null]);
        await recordCommercialAudit(client,shardId===currentShardId()?user.id:null,"commercial_policy_published","commercial_policy",policyId,{
          adminUserId:user.id,adminShardId:currentShardId(),policyCode:code,version,documentUrl:url,effectiveAt:effective.toISOString()
        });
      }
      for(const entry of clients){await entry.client.query("COMMIT");committed.push(entry.shardId);}
      return json({ok:true,policy:{id:policyId,policy_code:code,amount_basis:"active_or_destination_plan_monthly_price",version,amount_cents:null,currency:"BRL",enabled:true,policy_document_url:url,published_at:new Date().toISOString(),effective_at:effective.toISOString()},shards:committed},201,origin);
    }catch(error){
      for(const entry of clients)if(!committed.includes(entry.shardId))await entry.client.query("ROLLBACK").catch(()=>{});
      if(committed.length)await Promise.all(committed.map(shardId=>(accountPools?.[shardId]||pool).query("UPDATE public.commercial_policies SET enabled=FALSE,updated_at=NOW() WHERE id=$1",[policyId]).catch(()=>{})));
      console.error("Commercial policy publication failed",error.message);
      return json({error:error.code||"policy_publish_failed",message:"The policy was not safely published across all account shards. No new fee or penalty should be issued."},error.code==="policy_version_conflict"?409:503,origin);
    }finally{for(const entry of clients)entry.client.release();}
  }

  async function savePlan(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),requestedPlanId=typeof body.planId==="string"?body.planId:"",planId=requestedPlanId||randomUUID();
    const code=typeof body.code==="string"?body.code.trim().toLowerCase():"",name=typeof body.name==="string"?body.name.trim():"";
    const description=typeof body.description==="string"?body.description.trim().slice(0,2000):"",price=Number(body.priceCents);
    const currency=typeof body.currency==="string"?body.currency:"BRL",interval=typeof body.billingInterval==="string"?body.billingInterval:"monthly";
    const tier=typeof body.tierCode==="string"?body.tierCode:"",seats=Number(body.familySeats),sort=Number(body.sortOrder);
    const active=body.isActive===true,purchasable=body.isPurchasable===true;
    const includedSystems=Array.isArray(body.includedSystems)?[...new Set(body.includedSystems.filter(value=>typeof value==="string").map(value=>value.trim().toUpperCase()))]:null;
    const includedAreas=Array.isArray(body.includedAreas)?body.includedAreas:null;
    const supportedTiers=new Set(["essential","plus","premium","family-premium","family-advanced","family-ultimate"]);
    const familyTier=tier.startsWith("family-");
    if(!UUID.test(planId)||(!requestedPlanId&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code))||
      (requestedPlanId&&code.length>0&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code))||
      name.length<2||name.length>100||!Number.isSafeInteger(price)||price<100||currency!=="BRL"||interval!=="monthly"||
      !supportedTiers.has(tier)||!Number.isInteger(seats)||seats<0||seats>20||(familyTier&&seats<1)||(!familyTier&&seats!==0)||
      !Number.isInteger(sort)||sort<0||sort>9999||typeof body.isActive!=="boolean"||typeof body.isPurchasable!=="boolean"||!includedSystems||includedSystems.length>100||includedSystems.some(code=>!/^[A-Z0-9_-]{2,30}$/.test(code))||
      (includedAreas!==null&&(!includedAreas.every(area=>area&&typeof area==="object"&&typeof area.code==="string"&&typeof area.accessKey==="string"&&area.entitlements&&typeof area.entitlements==="object"&&!Array.isArray(area.entitlements)&&JSON.stringify(area.entitlements).length<=12000))))
      return json({error:"invalid_plan",message:"Use a unique plan code, name, BRL price, monthly interval, supported tier, a valid family-seat allowance and explicit availability settings."},400,origin);
    if(purchasable&&!active)return json({error:"inactive_plan_cannot_be_sold",message:"An inactive plan cannot be enabled for purchase."},409,origin);
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]],clients=[],committed=[];
    let savedPlan=null;
    try{
      for(const [shardId,database] of targets){
        const client=await database.connect();clients.push({shardId,database,client});await client.query("BEGIN");
        let existing=null;
        if(requestedPlanId){
          const found=await client.query("SELECT id,code,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable FROM public.plans WHERE id=$1 FOR UPDATE",[planId]);
          existing=found.rows[0]||null;
          if(!existing)throw Object.assign(new Error("The selected plan does not exist in every account shard."),{code:"plan_shard_mismatch"});
          if(code&&existing.code!==code)throw Object.assign(new Error("Plan codes are immutable after creation."),{code:"plan_code_immutable"});
        }else{
          const collision=await client.query("SELECT id FROM public.plans WHERE code=$1 LIMIT 1",[code]);
          if(collision.rowCount)throw Object.assign(new Error("This plan code already exists."),{code:"plan_code_conflict"});
        }
        if(existing&&(existing.tier_code!==tier||Number(existing.family_seats)!==seats||(existing.is_active&&!active))){
          const attached=await client.query("SELECT id FROM public.subscriptions WHERE plan_id=$1 AND status='active' AND current_period_end>NOW() LIMIT 1",[planId]);
          if(attached.rowCount)throw Object.assign(new Error("This plan has active memberships. Its access tier, family-seat allowance and active status cannot be changed until those memberships have ended or been migrated."),{code:"plan_has_active_memberships"});
        }
        const priceChanged=existing&&(Number(existing.price_cents)!==price||existing.currency!==currency||existing.billing_interval!==interval);
        if((purchasable&&!stripeReady()&&!(existing?.is_purchasable&&!priceChanged))||(existing?.is_purchasable&&priceChanged&&!stripeReady()))
          throw Object.assign(new Error("The Stripe API credential is required before enabling a new plan or changing the price of a plan already on sale."),{code:"stripe_not_configured"});
        const saved=existing
          ? await client.query("UPDATE public.plans SET name=$2,description=$3,price_cents=$4,currency=$5,billing_interval=$6,tier_code=$7,family_seats=$8,is_active=$9,is_purchasable=$10,sort_order=$11 WHERE id=$1 RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
              [planId,name,description||null,price,currency,interval,tier,seats,active,active&&purchasable,sort])
          : await client.query("INSERT INTO public.plans(id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
              [planId,code,name,description||null,price,currency,interval,tier,seats,active,active&&purchasable,sort]);
        savedPlan=saved.rows[0];
        const activeSystems=await client.query("SELECT id,code,access_key,entitlement_template FROM public.systems WHERE is_active=TRUE ORDER BY code");
        const systemMap=new Map(activeSystems.rows.map(row=>[row.code,row]));
        if(includedSystems.some(code=>!systemMap.has(code)))throw Object.assign(new Error("One or more selected areas are not active on every account shard."),{code:"plan_system_mismatch"});
        const areaMap=new Map((includedAreas||includedSystems.map(code=>({code,accessKey:systemMap.get(code).access_key,entitlements:systemMap.get(code).entitlement_template||{}}))).map(area=>[area.code,area]));
        if(areaMap.size!==includedSystems.length||includedSystems.some(code=>areaMap.get(code)?.accessKey!==systemMap.get(code).access_key))throw Object.assign(new Error("The selected area access keys do not match the canonical system registry."),{code:"plan_area_key_mismatch"});
        await client.query("DELETE FROM public.plan_area_entitlements WHERE plan_id=$1",[planId]);
        await client.query("DELETE FROM public.plan_system_access WHERE plan_id=$1",[planId]);
        for(const code of includedSystems){
          const system=systemMap.get(code),area=areaMap.get(code);
          await client.query("INSERT INTO public.plan_system_access(plan_id,system_id) VALUES($1,$2)",[planId,system.id]);
          await client.query(
            "INSERT INTO public.plan_area_entitlements(plan_id,system_id,access_key,enabled,entitlements,updated_at) VALUES($1,$2,$3,TRUE,$4::jsonb,NOW())",
            [planId,system.id,system.access_key,JSON.stringify(area.entitlements||system.entitlement_template||{})]
          );
        }
        const areasLimit=includedSystems.length;
        const featureRows=[["areas.total_limit",areasLimit],["areas.individual_limit",areasLimit],["areas.family_exclusive_limit",0]];
        if(familyTier)featureRows.push(["family.extra_guest_accounts",seats]);
        for(const [featureCode,featureValue] of featureRows)await client.query(
          "INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value,updated_at) VALUES($1,'CORE',$2,$3::jsonb,NOW()) ON CONFLICT(plan_id,product_code,feature_code) DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW()",
          [planId,featureCode,JSON.stringify(featureValue)]);
        if(!familyTier)await client.query("DELETE FROM public.plan_feature_values WHERE plan_id=$1 AND product_code='CORE' AND feature_code='family.extra_guest_accounts'",[planId]);
      }
      for(const entry of clients){await entry.client.query("COMMIT");committed.push(entry.shardId);}
      return json({ok:true,plan:savedPlan,shards:committed},200,origin);
    }catch(error){
      for(const entry of clients)if(!committed.includes(entry.shardId))await entry.client.query("ROLLBACK").catch(()=>{});
      if(committed.length)await Promise.all(committed.map(shardId=>(accountPools?.[shardId]||pool).query("UPDATE public.plans SET is_purchasable=FALSE WHERE id=$1",[planId]).catch(()=>{})));
      console.error("Commercial plan save failed",error.message);
      const conflict=["plan_code_conflict","plan_code_immutable","plan_shard_mismatch","plan_has_active_memberships","plan_system_mismatch","plan_area_key_mismatch"].includes(error.code);
      return json({error:error.code||"plan_save_failed",message:error.message||"The plan could not be saved on every account shard."},conflict?409:error.code==="stripe_not_configured"?409:503,origin);
    }finally{for(const entry of clients)entry.client.release();}
  }

  async function setPlanAvailability(req,origin){
    const user=await admin(req,origin);if(user.response)return user.response;
    const body=await bodyOf(req),id=typeof body.planId==="string"?body.planId:"";
    if(!UUID.test(id)||typeof body.isPurchasable!=="boolean")return json({error:"invalid_plan_update"},400,origin);
    if(body.isPurchasable&&!stripeReady())return json({error:"stripe_not_configured",message:"Configure the server Stripe secret before enabling checkout."},409,origin);
    const targets=accountPools?Object.entries(accountPools):[[currentShardId(),pool]];
    const results=await Promise.all(targets.map(async([shardId,database])=>({shardId,result:await database.query("UPDATE public.plans SET is_purchasable=$2 WHERE id=$1 AND is_active=TRUE AND price_cents>=100 AND currency='BRL' RETURNING id,code,name,price_cents,currency,is_active,is_purchasable",[id,body.isPurchasable])}))).catch(()=>null);
    if(!results||results.some(entry=>!entry.result.rowCount)){
      await Promise.all(targets.map(([,database])=>database.query("UPDATE public.plans SET is_purchasable=FALSE WHERE id=$1",[id]).catch(()=>{})));
      return json({error:"plan_unavailable",message:"The plan could not be updated consistently across all account shards."},409,origin);
    }
    return json({ok:true,plan:results[0].result.rows[0],shards:results.map(entry=>entry.shardId)},200,origin);
  }

  async function handleChargeRefundWebhook(event,refundObject){
    const paymentIntentId=typeof refundObject.payment_intent==="string"?refundObject.payment_intent:
      typeof refundObject.payment_intent?.id==="string"?refundObject.payment_intent.id:"";
    if(!paymentIntentId)return {ok:true,ignored:true,reason:"refund_missing_payment_intent"};
    if(!stripeReady())throw new Error("Stripe API credentials are required to reconcile refund events.");
    const paymentIntentResponse=await stripeFetch("https://api.stripe.com/v1/payment_intents/"+encodeURIComponent(paymentIntentId),{
      headers:{Authorization:"Bearer "+STRIPE_SECRET_KEY}
    });
    const paymentIntent=await paymentIntentResponse.json().catch(()=>({}));
    if(!paymentIntentResponse.ok||paymentIntent.id!==paymentIntentId)throw new Error("Stripe PaymentIntent could not be verified for the refund event.");
    const chargeId=typeof paymentIntent.metadata?.charge_id==="string"?paymentIntent.metadata.charge_id:"";
    if(!UUID.test(chargeId)){
      for(const [membershipShardId,membershipPool] of Object.entries(accountPools||{})){
        const paymentLookup=await membershipPool.query(
          "SELECT id,user_id,status,amount_cents,currency,provider_transaction_id,provider_paid_amount_cents FROM public.payments WHERE provider='stripe' AND provider_transaction_id=$1 LIMIT 1",
          [paymentIntentId]
        );
        const payment=paymentLookup.rows[0];
        if(!payment)continue;
        const membershipClient=await membershipPool.connect();
        try{
          await membershipClient.query("BEGIN");
          const locked=await membershipClient.query(
            "SELECT id,status,amount_cents,currency,provider_transaction_id,provider_paid_amount_cents FROM public.payments WHERE id=$1 AND provider='stripe' AND provider_transaction_id=$2 FOR UPDATE",
            [payment.id,paymentIntentId]
          );
          const current=locked.rows[0];
          if(!current){await membershipClient.query("ROLLBACK");continue;}
          const digest=hash(JSON.stringify(event));
          const inserted=await membershipClient.query(
            "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE (public.payment_events.processing_status='failed' OR (public.payment_events.processing_status='received' AND public.payment_events.received_at < NOW()-INTERVAL '15 minutes')) AND public.payment_events.payload_sha256=EXCLUDED.payload_sha256 RETURNING id",
            [event.id,current.id,event.type,digest]
          );
          if(!inserted.rowCount){await membershipClient.query("COMMIT");return {ok:true,duplicate:true,paymentId:current.id,shard:membershipShardId};}
          const eventRowId=inserted.rows[0].id;
          const paidCents=Number(current.provider_paid_amount_cents||current.amount_cents);
          const refundedCents=Number(refundObject.amount_refunded);
          const currency=String(refundObject.currency||"").toUpperCase();
          const refundRows=Array.isArray(refundObject.refunds?.data)?refundObject.refunds.data:[];
          const refundStatusesVerified=refundRows.length>0&&!refundObject.refunds?.has_more&&refundRows.every(item=>item?.status==="succeeded");
          const refundIds=refundRows.map(item=>item?.id).filter(id=>typeof id==="string").slice(0,20);
          const valid=refundStatusesVerified&&paymentIntent.status==="succeeded"&&paymentIntent.livemode===event.livemode&&
            Number(paymentIntent.amount)===paidCents&&Number(refundObject.amount)===paidCents&&
            currency===String(current.currency).trim().toUpperCase()&&Number.isSafeInteger(refundedCents)&&
            refundedCents>0&&refundedCents<=paidCents;
          const fullyRefunded=valid&&refundedCents>=paidCents;
          const result={
            paymentIntentId,providerChargeId:refundObject.id||null,refundIds,
            amountRefundedCents:Number.isFinite(refundedCents)?refundedCents:null,
            originalAmountCents:paidCents,currency,refundStatusesVerified,fullyRefunded,requiresManualReview:true,
            reason:valid?(fullyRefunded?"membership_payment_refunded":"membership_partial_refund_requires_review"):"membership_refund_validation_mismatch"
          };
          await membershipClient.query(
            "UPDATE public.payments SET status=$2 WHERE id=$1 AND status<>'rejected'",
            [current.id,fullyRefunded?"refunded":"disputed"]
          );
          await membershipClient.query(
            "UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId,JSON.stringify(result)]
          );
          await membershipClient.query("COMMIT");
          return {ok:true,refunded:fullyRefunded,manualReview:true,paymentId:current.id,shard:membershipShardId,...result};
        }catch(error){
          await membershipClient.query("ROLLBACK").catch(()=>{});
          throw error;
        }finally{membershipClient.release();}
      }
      return {ok:true,ignored:true,reason:"payment_intent_not_mapped"};
    }
    const directoryResult=await directoryPool.query(
      "SELECT shard_id FROM public.account_charge_directory WHERE provider='stripe' AND charge_id=$1 LIMIT 1",
      [chargeId]
    );
    const shardId=directoryResult.rows[0]?.shard_id;
    const targetPool=shardId&&accountPools?.[shardId]?accountPools[shardId]:(shardId===currentShardId()?pool:null);
    if(!targetPool)throw new Error("The refund charge could not be routed to its account shard.");
    const client=await targetPool.connect();
    try{
      await client.query("BEGIN");
      const chargeResult=await client.query(
        "SELECT id,owner_user_id,charge_type,status,amount_cents,currency,related_occurrence_id,payment_intent_id,metadata FROM public.account_charges WHERE id=$1 AND provider='stripe' AND payment_intent_id=$2 FOR UPDATE",
        [chargeId,paymentIntentId]
      );
      const charge=chargeResult.rows[0];
      if(!charge)throw new Error("The refund PaymentIntent does not match an issued Southstabr charge.");
      const digest=hash(JSON.stringify(event));
      const inserted=await client.query(
        "INSERT INTO public.account_charge_events(provider,provider_event_id,event_type,charge_id,payload_sha256,processing_status) VALUES('stripe',$1,$2,$3,$4,'received') ON CONFLICT(provider,provider_event_id) DO UPDATE SET processing_status='received',received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE (public.account_charge_events.processing_status='failed' OR (public.account_charge_events.processing_status='received' AND public.account_charge_events.received_at < NOW()-INTERVAL '15 minutes')) AND public.account_charge_events.payload_sha256=EXCLUDED.payload_sha256 RETURNING id",
        [event.id,event.type,charge.id,digest]
      );
      if(!inserted.rowCount){
        await client.query("COMMIT");
        return {ok:true,duplicate:true,charge:charge.id};
      }
      const eventRowId=inserted.rows[0].id;
      const totalCents=Number(refundObject.amount);
      const refundedCents=Number(refundObject.amount_refunded);
      const currency=String(refundObject.currency||"").toUpperCase();
      const refundRows=Array.isArray(refundObject.refunds?.data)?refundObject.refunds.data:[];
      const refundStatusesVerified=refundRows.length>0&&!refundObject.refunds?.has_more&&refundRows.every(item=>item?.status==="succeeded");
      const valid=refundStatusesVerified&&paymentIntent.status==="succeeded"&&paymentIntent.livemode===event.livemode&&
        Number(paymentIntent.amount)===Number(charge.amount_cents)&&totalCents===Number(charge.amount_cents)&&
        currency===String(charge.currency).trim().toUpperCase()&&Number.isSafeInteger(refundedCents)&&
        refundedCents>0&&refundedCents<=Number(charge.amount_cents);
      const fullyRefunded=valid&&refundedCents>=Number(charge.amount_cents);
      const refundIds=refundRows.map(item=>item?.id).filter(id=>typeof id==="string").slice(0,20);
      const result={
        paymentIntentId,providerChargeId:refundObject.id||null,refundIds,
        amountRefundedCents:Number.isFinite(refundedCents)?refundedCents:null,
        originalAmountCents:Number(charge.amount_cents),currency,
        refundStatusesVerified,fullyRefunded,requiresManualReview:true,
        reason:valid?(fullyRefunded?"full_refund_recorded_pending_business_review":"partial_refund_requires_review"):"refund_validation_mismatch"
      };
      const nextStatus=valid&&fullyRefunded?"refunded":"manual_review";
      await client.query(
        "UPDATE public.account_charges SET status=$2,metadata=metadata||$3::jsonb,updated_at=NOW() WHERE id=$1",
        [charge.id,nextStatus,JSON.stringify({refund:{...result,eventId:event.id,receivedAt:new Date().toISOString()}})]
      );
      await client.query(
        "UPDATE public.account_charge_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
        [eventRowId,JSON.stringify(result)]
      );
      await client.query("COMMIT");
      return {ok:true,refunded:nextStatus==="refunded",manualReview:nextStatus==="manual_review",charge:charge.id,...result};
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    }finally{client.release();}
  }

  async function handleChargeWebhook(event){
    if(!stripeEventMatchesConfiguredMode(event,STRIPE_SECRET_KEY))return {ok:true,ignored:true,reason:"livemode_mismatch"};
    const session=event?.data?.object||{};
    if(event?.type==="charge.refunded")return await handleChargeRefundWebhook(event,session);
    const order=typeof session.client_reference_id==="string"?session.client_reference_id:"";
    const allowed=["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"];
    if(!order||!allowed.includes(event?.type))return null;
    const lookup=await pool.query("SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,related_occurrence_id,checkout_session_id,metadata FROM public.account_charges WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1",[order]);
    const charge=lookup.rows[0];if(!charge)return null;
    const raw=JSON.stringify(event),digest=hash(raw);
    const inserted=await pool.query("INSERT INTO public.account_charge_events(provider,provider_event_id,event_type,charge_id,payload_sha256,processing_status) VALUES('stripe',$1,$2,$3,$4,'received') ON CONFLICT(provider,provider_event_id) DO UPDATE SET processing_status='received',received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE (public.account_charge_events.processing_status='failed' OR (public.account_charge_events.processing_status='received' AND public.account_charge_events.received_at < NOW()-INTERVAL '15 minutes')) AND public.account_charge_events.payload_sha256=EXCLUDED.payload_sha256 RETURNING id",[event.id,event.type,charge.id,digest]);
    if(!inserted.rowCount)return {ok:true,duplicate:true,charge:charge.id};
    const eventId=inserted.rows[0].id;
    const setEvent=(status,result)=>pool.query("UPDATE public.account_charge_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",[eventId,status,JSON.stringify(result||{})]);
    const expectedAttempt=Math.max(1,Number(charge.metadata?.checkoutAttempt||1));
    const eventAttempt=Math.max(1,Number(session.metadata?.checkout_attempt||1));
    const sameCheckoutAttempt=eventAttempt===expectedAttempt&&session.id?.startsWith("cs_")&&(!charge.checkout_session_id||charge.checkout_session_id===session.id);
    if(event.type==="checkout.session.async_payment_failed"||event.type==="checkout.session.expired"){
      if(!sameCheckoutAttempt){await setEvent("ignored",{reason:"stale_checkout_attempt"});return {ok:true,ignored:true,stale:true};}
      const next=event.type.endsWith("expired")?"cancelled":"failed";
      const changed=await pool.query("UPDATE public.account_charges SET status=$2,checkout_session_id=COALESCE(checkout_session_id,$3),checkout_url=NULL,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment') AND COALESCE((metadata->>'checkoutAttempt')::integer,1)=$4 RETURNING id",[charge.id,next,session.id,expectedAttempt]);
      if(!changed.rowCount){await setEvent("ignored",{reason:"stale_or_already_processed_checkout_attempt"});return {ok:true,ignored:true,stale:true};}
      if(charge.charge_type==="plan_change_fee")await pool.query("UPDATE public.plan_change_requests SET status='expired',updated_at=NOW() WHERE charge_id=$1 AND status IN ('awaiting_payment','requested')",[charge.id]);
      await setEvent("processed",{status:next,checkoutAttempt:expectedAttempt});return {ok:true,processed:true,status:next};
    }
    if(!sameCheckoutAttempt){await setEvent("ignored",{reason:"stale_checkout_attempt"});return {ok:true,ignored:true,stale:true};}
    if(event.type==="checkout.session.completed"&&session.payment_status!=="paid"){await setEvent("processed",{pending:true,paymentStatus:session.payment_status||null,checkoutAttempt:expectedAttempt});return {ok:true,pending:true};}
    const expectedCheckoutAmount=Number(charge.metadata?.checkoutTotalAmountCents||charge.amount_cents);
    const valid=stripeEventMatchesConfiguredMode({livemode:session.livemode},STRIPE_SECRET_KEY)&&session.id?.startsWith("cs_")&&session.status==="complete"&&session.mode==="payment"&&session.payment_status==="paid"&&
      session.client_reference_id===charge.provider_order_id&&session.metadata?.charge_id===charge.id&&Number.isSafeInteger(expectedCheckoutAmount)&&Number(session.amount_total)===expectedCheckoutAmount&&
      String(session.currency||"").toUpperCase()===String(charge.currency).trim().toUpperCase();
    if(!valid){
      await pool.query("UPDATE public.account_charges SET status='manual_review',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment','failed')",
        [charge.id,session.id,typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id||null,typeof session.customer==="string"?session.customer:session.customer?.id||null]);
      await setEvent("manual_review",{reason:"checkout_session_mismatch"});
      return {ok:true,manualReview:true,charge:charge.id};
    }
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const locked=await client.query("SELECT id,status,charge_type,related_occurrence_id,checkout_session_id,metadata FROM public.account_charges WHERE id=$1 FOR UPDATE",[charge.id]);
      const current=locked.rows[0];
      if(!current){await client.query("UPDATE public.account_charge_events SET processing_status='ignored',processed_at=NOW() WHERE id=$1",[eventId]);await client.query("COMMIT");return {ok:true,ignored:true};}
      if(current.status==="paid"){await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({alreadyPaid:true})]);await client.query("COMMIT");return {ok:true,alreadyPaid:true};}
      const currentAttempt=Math.max(1,Number(current.metadata?.checkoutAttempt||1));
      if(currentAttempt!==eventAttempt||(current.checkout_session_id&&current.checkout_session_id!==session.id)){
        await client.query("UPDATE public.account_charge_events SET processing_status='ignored',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({reason:"stale_checkout_attempt"})]);
        await client.query("COMMIT");return {ok:true,ignored:true,stale:true};
      }
      const paymentIntentId=typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id||null;
      const customerId=typeof session.customer==="string"?session.customer:session.customer?.id||null;
      const manualReview=async(reason,extra={})=>{
        await client.query("UPDATE public.account_charges SET status='manual_review',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,paid_at=COALESCE(paid_at,NOW()),updated_at=NOW() WHERE id=$1",
          [charge.id,session.id,paymentIntentId,customerId]);
        await client.query("UPDATE public.account_charge_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventId,JSON.stringify({reason,...extra})]);
        await client.query("COMMIT");
        return {ok:true,manualReview:true,charge:charge.id,reason};
      };
      if(!["draft","awaiting_payment","failed"].includes(current.status))return await manualReview("charge_not_payable",{chargeStatus:current.status});
      if(current.charge_type==="plan_change_fee"){
        const requestId=current.metadata?.planChangeRequestId,targetId=current.metadata?.requestedPlanId;
        if(!UUID.test(String(requestId||""))||!UUID.test(String(targetId||"")))return await manualReview("plan_change_metadata_invalid");
        const change=await client.query(
          "SELECT r.id,r.user_id,r.current_subscription_id,r.requested_plan_id,r.status,r.fee_amount_cents,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,s.status AS subscription_status,(s.current_period_end>NOW()) AS subscription_period_active,s.currency AS current_currency,p.price_cents,p.currency,p.is_active,p.is_purchasable FROM public.plan_change_requests r JOIN public.subscriptions s ON s.id=r.current_subscription_id AND s.user_id=r.user_id JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.id=$1 AND r.charge_id=$2 FOR UPDATE OF r,s",
          [requestId,charge.id]);
        if(!change.rowCount){
          await client.query("UPDATE public.plan_change_requests SET status='cancelled',updated_at=NOW() WHERE id=$1 AND charge_id=$2 AND status IN ('awaiting_payment','requested')",[requestId,charge.id]);
          return await manualReview("plan_change_request_not_found");
        }
        const row=change.rows[0],fee=Number(row.fee_amount_cents),initialPlan=Number(row.initial_plan_amount_cents);
        const expectedTotal=initialPlan+fee;
        const metadataValid=Number.isSafeInteger(fee)&&fee===Number(row.fee_amount_cents)&&Number.isSafeInteger(initialPlan)&&initialPlan===Number(row.price_cents)&&
          Number(row.initial_total_amount_cents)===expectedTotal&&Number(charge.amount_cents)===expectedTotal&&
          Number(current.metadata?.initialPlanAmountCents)===initialPlan&&Number(current.metadata?.feeAmountCents)===fee&&
          Number(current.metadata?.checkoutTotalAmountCents)===expectedTotal&&Number(session.amount_total)===expectedTotal&&
          Number(session.metadata?.initial_plan_amount_cents)===initialPlan&&Number(session.metadata?.change_fee_amount_cents)===fee;
        const eligible=metadataValid&&row.requested_plan_id===targetId&&["awaiting_payment","requested"].includes(row.status)&&
          row.subscription_status==="active"&&row.subscription_period_active===true&&row.is_active===true&&row.is_purchasable===true&&
          row.currency===row.current_currency&&Number.isInteger(Number(row.billing_day))&&validTimeZone(row.billing_timezone);
        if(!eligible){
          const nextStatus=row.subscription_status==="expired"||row.subscription_period_active===false?"expired":"cancelled";
          if(["awaiting_payment","requested"].includes(row.status))await client.query("UPDATE public.plan_change_requests SET status=$2,updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested')",[row.id,nextStatus]);
          return await manualReview("plan_change_subscription_or_amount_not_eligible",{requestStatus:row.status,subscriptionStatus:row.subscription_status,metadataValid});
        }
        const cooldown=await client.query(
          "SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' AND id<>$2 LIMIT 1",
          [row.user_id,row.id]);
        if(cooldown.rowCount)return await manualReview("plan_change_five_month_cooldown");
        let firstRecurringAt;
        const paymentConfirmedAt=Number(event.created)>0&&Number.isSafeInteger(Number(event.created))
          ?new Date(Number(event.created)*1000):null;
        if(!paymentConfirmedAt||Number.isNaN(paymentConfirmedAt.getTime()))
          return await manualReview("stripe_event_timestamp_invalid");
        try{firstRecurringAt=calculateFirstRecurringDate(paymentConfirmedAt,Number(row.billing_day),row.billing_timezone);}
        catch{return await manualReview("plan_change_billing_schedule_invalid");}
        const updatedSubscription=await client.query(
          "UPDATE public.subscriptions SET plan_id=$2,price_cents=$3,currency=$4,current_period_start=NOW(),current_period_end=$5,billing_day=$6,billing_timezone=$7,next_billing_at=$5,updated_at=NOW() WHERE id=$1 AND status='active' AND current_period_end>NOW() RETURNING id",
          [row.current_subscription_id,targetId,row.price_cents,row.currency,firstRecurringAt,row.billing_day,row.billing_timezone]);
        if(!updatedSubscription.rowCount){
          await client.query("UPDATE public.plan_change_requests SET status='expired',updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested')",[requestId]);
          return await manualReview("plan_change_subscription_changed");
        }
        const paymentOrder=charge.provider_order_id+":initial-plan";
        await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,amount_cents,currency,status,paid_at,provider_order_id,provider_transaction_id,checkout_url,provider_customer_id,payment_confirmed_at,provider_paid_amount_cents) VALUES($1,$2,'stripe',$3,$4,$5,'approved',NOW(),$6,$7,$8,$9,NOW(),$10) ON CONFLICT(provider_order_id) WHERE provider_order_id IS NOT NULL DO NOTHING",
          [row.user_id,row.current_subscription_id,session.id,initialPlan,row.currency,paymentOrder,paymentIntentId,session.url,customerId,expectedTotal]);
        const completed=await client.query(
          "UPDATE public.plan_change_requests SET status='completed',confirmed_at=NOW(),completed_at=NOW(),first_recurring_at=$2,updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested') RETURNING id",
          [requestId,firstRecurringAt]);
        if(!completed.rowCount)throw new Error("Plan change request could not be completed after subscription update.");
      }else if(current.charge_type==="penalty"&&current.related_occurrence_id){
        const occurrence=await client.query("SELECT id,status FROM public.account_occurrences WHERE id=$1 AND owner_user_id=$2 FOR UPDATE",[current.related_occurrence_id,charge.owner_user_id]);
        if(!occurrence.rowCount||occurrence.rows[0].status!=="penalty_pending")return await manualReview("penalty_occurrence_not_pending");
        const resolved=await client.query("UPDATE public.account_occurrences SET status='resolved',resolved_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='penalty_pending' RETURNING id",[current.related_occurrence_id,charge.owner_user_id]);
        if(!resolved.rowCount)return await manualReview("penalty_occurrence_state_changed");
        await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND restriction_type='penalty_pending' AND state='active'",[current.related_occurrence_id]);
      }else if(current.charge_type!=="other"){
        return await manualReview("unsupported_charge_type",{chargeType:current.charge_type});
      }
      const paid=await client.query("UPDATE public.account_charges SET status='paid',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,paid_at=NOW(),updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment','failed') RETURNING id",
        [charge.id,session.id,paymentIntentId,customerId]);
      if(!paid.rowCount)throw new Error("Charge state changed before payment finalization.");
      await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({chargePaid:true,checkoutSessionId:session.id})]);
      await client.query("COMMIT");return {ok:true,paid:true,charge:charge.id};
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      await pool.query("UPDATE public.account_charge_events SET processing_status='failed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",[eventId,JSON.stringify({reason:"charge_processing_failed"})]).catch(()=>{});
      console.error("Independent charge webhook failed",error.message);throw error;
    }finally{client.release();}
  }

  return { overview,createPlanCheckout,previewPlanChange,changePlan,cancelPlanChange,reviewOccurrence,voidOccurrence,submitOccurrenceContest,reviewContest,adjudicatePendingContests,detectSequentialHandoffSignals,publishEnforcementConfig,createPenaltyCheckout,retryPenaltyCheckout,acknowledgeWarning,publishPolicy,savePlan,setPlanAvailability,handleChargeWebhook };
}


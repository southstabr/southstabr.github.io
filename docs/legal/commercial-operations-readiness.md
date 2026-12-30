# Commercial operations: legal and release readiness

**Status: internal implementation note. Not a published contract, legal opinion, tax opinion, or customer policy.**  
**Snapshot: 30 December 2026. Source branch: MAIN.**

This note records the actual implementation and live release state. It distinguishes code that is deployed from commercial features that are deliberately staged. A green build does not mean an unapproved charge can be issued.

## Current production boundaries

- The public catalogue contains six plan records, mirrored across ACCOUNTS A, B and C. Essential at R$15/month is the only plan currently marked purchasable. The other plans remain unavailable for new checkout.
- Essential currently uses the existing one-time Stripe Payment Link. It grants 30 days from a verified payment and renews manually. The link has one BRL 15.00 one-time price; automatic tax is disabled.
- No automatic recurring charge is active for customers. The recurring Stripe price for Essential is created in live mode but is inactive. The plan row points to that price with billing_mode=staged; it is not configured to sell subscriptions.
- No plan-change fee or simultaneous-use penalty is currently enabled. Both policy rows remain disabled and unpublished in each account shard. Enforcement tolerance intervals remain unset. No penalty or plan-change charge has been issued.
- Additional plans must not be made purchasable merely because their catalogue rows or Stripe products exist. Confirm plan availability, prices, features, tax treatment, customer terms and checkout behaviour before enabling them.

## Membership billing and recurring-billing implementation

The existing Essential one-time checkout remains supported. The existing Payment Link and its one-time price have not been replaced.

The code now also supports a separate Stripe Billing subscription path, but it is deliberately staged:
- The additive migration 2026_12_30_009_subscription_recurring_billing is installed on ACCOUNTS A, B and C.
- It adds recurring price mapping, provider subscription/customer identifiers, billing-mode state and a unique provider-invoice reference on the existing payments ledger.
- The Core webhook handler accepts signed invoice.paid and invoice.payment_failed events. It verifies the mapped subscription and recurring price, amount, currency and invoice period; prevents duplicate invoice records; updates the existing subscription period; and records the invoice in the existing payment ledger.
- A first subscription invoice is not inserted a second time, because the initial Checkout payment already has a payment record.
- A failed recurring invoice changes the subscription to past_due, leaves the Dashboard available for invoice resolution, and withholds contracted-area entitlements until payment is confirmed.
- A verified paid invoice restores the active subscription period and triggers the existing directory synchronisation.

The live monthly price created for staging is price_1UsSSoRjnjJqSnyYJt4p8fhS for the existing Essential product, BRL 15.00 per month. It is inactive, and the plan remains staged. There are no active recurring subscriptions at this snapshot.

The production Stripe webhook endpoint is enabled and now subscribes to:
- checkout.session.completed
- checkout.session.async_payment_succeeded
- checkout.session.async_payment_failed
- checkout.session.expired
- charge.refunded
- invoice.paid
- invoice.payment_failed

The webhook signing secret is stored in the Neon Function environment. The dynamic STRIPE_SECRET_KEY is not configured in that environment. Do not start dynamic plan-change or penalty Checkout Sessions until it is securely configured. It must never be committed to Git, placed in browser code, or pasted into a chat.

The Stripe account's Tax Settings inspection reported that Stripe Tax is not supported for this account country. The existing Payment Link has automatic tax disabled. Before replacing it with a subscription Payment Link, the service owner must decide whether tax is collected outside Stripe, whether another supported tax treatment is used, and approve the customer-facing tax disclosure. Do not silently enable recurring customer charges or claim that tax is configured.

## Plan changes

The plan-change backend and customer Dashboard workflow are implemented:
- The fee is calculated as 50% of the destination plan's monthly price.
- The initial charge is destination-plan price plus the fee.
- The current subscription and entitlements stay unchanged until the matching provider payment is confirmed.
- The customer chooses a billing day and timezone. The next recurring date is the same day two calendar months after the month of confirmation. If the selected day does not exist in that month, it is clamped to that month's final day.
- The immediately following month is free of a recurring plan payment.
- A completed plan change consumes the five-month change allowance; an unpaid cancellation does not.
- The existing payment and charge ledgers retain separate records and do not duplicate plan charges.

Plan-change checkout remains fail-closed until the plan-change policy is published and effective and the server-side Stripe API key is configured. No policy version should be enabled using example values or this internal note as its customer-facing policy URL.

## Sessions, evidence and progressive enforcement

The Finance Worker allows multiple authenticated sessions but serialises writes per account through a D1 write lease. A conflict is recorded only when a distinct session attempts a database write while another session owns the active write lease. Merely having multiple authenticated browsers, changing devices, or exporting/importing between sessions is not an occurrence.

The Finance Worker sends a signed conflict record to Core. Core records the evidence as pending review. An authorised owner must confirm or dismiss it with a written reason before a warning stage advances.

The Core implementation includes:
- the first warning with no module block;
- a second warning with a 24-hour temporary restriction;
- a third warning with termination of one involved session, without automatic subscription cancellation;
- a fourth confirmed occurrence entering penalty review and requiring the effective penalty policy and Stripe checkout configuration.

Progression intervals are stored in the per-shard enforcement configuration and are configurable through the owner-only Central Control. No arbitrary default interval is enabled. Stages beyond the first remain inactive until approved intervals and a published customer-facing policy are present.

Family guests have their own user identities and sessions. They are not counted as the family owner's shared credential sessions. The owner console displays active sessions and identifies Family membership separately.

## Internal penalty and restriction handling

A penalty, when all policy and payment gates are satisfied, is a separate Southstabr commercial charge. It is not a bank debit and does not replace the regular membership payment. The amount is calculated from the current monthly subscription price, not from a fixed policy amount.

The server creates a separate charge record and Stripe Checkout only after an administrator confirms the occurrence and the policy is published/effective. The payment is considered paid only when a signed, idempotently processed Stripe event confirms it. A browser success page is not evidence of payment.

A pending penalty restriction leaves the Dashboard available and blocks contracted areas at the server authorization layer. The customer retains payment, contest, support and account-commercial information. Original entitlements are not overwritten; regularisation lifts the restriction and restores the entitlement that was already held. Data is not deleted.

An accepted contest voids the occurrence, withdraws active warnings, lifts restrictions and cancels unpaid penalty checkouts. A paid penalty is moved to manual refund review; the occurrence decision does not silently issue a refund. Administrative cancellation of an invalid occurrence is audited and preserves the original record.

## Central Administrative Control

The independent owner workspace now contains a Commercial Control section. Its protected backend reads live records from ACCOUNTS A, B and C:
- subscriptions and plan-change requests;
- the existing membership payment ledger, including invoice references;
- separate additional charges and penalties;
- active sessions, Family membership identity, concurrent-write signals and occurrence evidence;
- restrictions, policy versions and warning-stage configuration.

The owner-only route rejects requests without the dedicated private owner session. Administrative occurrence review, contest review, policy publication, interval publication and void/correction operations remain server-authorised and audited.

The owner singleton has not been claimed. ACCOUNTS A contains one active admin candidate, southstabr.owner; ACCOUNTS B and C contain no active admin users. DIRECTORY contains no owner singleton registration yet. The independent bootstrap requires the existing account password and MFA enrolment. Do not manually promote another account or bypass that bootstrap.

## Database and release state

The three account shards each contain six plan rows and share the same schema migration history. At this snapshot:
- ACCOUNTS A: one user, one active admin candidate, zero subscriptions, zero additional charges, zero payment records.
- ACCOUNTS B: zero users, zero active admin users, zero subscriptions, zero charges, zero payment records.
- ACCOUNTS C: zero users, zero active admin users, zero subscriptions, zero charges, zero payment records.

Applied commercial migrations include 2026_12_30_001 through 2026_12_30_007 and 2026_12_30_009_subscription_recurring_billing. The latest recurring-billing migration is present on A, B and C MAIN.

The active Neon Core Function deployment is 82 on the ACCOUNTS A MAIN branch. It contains the updated owner commercial API, past-due Dashboard handling and recurring invoice processor. Its environment contains the A/B/C and DIRECTORY database secrets, auth secret, Stripe webhook secret, and the existing Payment Link configuration. It does not contain STRIPE_SECRET_KEY.

The public Pages deployment from MAIN commit 29e7e243 succeeded, including the owner commercial page assets. Later MAIN commits adjust automated scroll tests; the latest Core workflow is being used to validate those tests and the latest source state.

## Required release gates

Do not mark full commercial production readiness until:
1. The owner completes the protected singleton bootstrap and MFA enrolment.
2. The service owner confirms tax collection/treatment for the recurring Payment Link; Stripe Tax is unavailable for the connected account country.
3. The owner securely configures the live Stripe API secret in Neon Functions.
4. The customer-facing Terms/policies for plan-change fees and penalties are approved, published on the official site, and effective.
5. The owner sets and approves the warning-stage tolerance intervals.
6. A controlled Stripe test-mode checkout verifies both the current one-time flow and the subscription invoice cycle without using real customer funds.
7. Browser, backend, live route and webhook verification all pass on the exact MAIN source/deployment.

No automatic recurring charge, plan-change fee or penalty should be activated merely to make a dashboard appear complete. No test payment, customer record or owner identity should be fabricated.

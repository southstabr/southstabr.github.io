# Commercial operations: legal and release readiness

**Status: internal implementation note. Not a published contract, legal opinion, or customer policy.**

This release adds code and database support for plan changes, one-time checkout, independent charges, reviewable concurrent-session signals, progressive warnings and the account dashboard. The current public catalogue is priced in Brazilian reais. Essential is currently the only plan enabled for purchase. Other listed plans remain unavailable until deliberately enabled by an authorised administrator.

## Billing model currently implemented

Membership payment is a one-time Stripe Checkout payment for 30 days of access, followed by manual renewal. The implementation does not create an automatic recurring debit or a Stripe Billing subscription. The server obtains plan prices from the account database; browser-supplied amounts are never trusted. A verified Stripe webhook is the authority for payment confirmation and membership activation.

A requested plan change is a separate workflow. The existing plan and entitlement remain unchanged until the plan-change Checkout Session has been paid and matched to the account, request, full initial amount and currency by a verified webhook. After confirmation, the destination plan becomes active immediately and its access period ends on the selected first monthly payment date, two calendar months later. The initial checkout contains the destination plan's monthly price plus the 50% plan-change fee. The subsequent membership payment follows the existing one-time/manual-renewal model; this implementation does not create an automatic Stripe Billing subscription or bank debit.

## Fees and penalties

The plan-change fee formula is implemented as 50% of the destination plan's monthly price, with an initial checkout equal to the destination price plus that fee. A penalty is calculated as one monthly price of the active plan. These formulas are not legal approval: both policy records are seeded disabled and unpublished, and no customer-facing policy is effective. A fee or penalty cannot be issued until an administrator publishes the appropriate versioned policy, an official customer-accessible HTTPS document and an effective date. The code requires the policy to be enabled and effective before it creates a charge.

The first three administrator-confirmed occurrences produce progressive warnings. A fourth or later confirmed occurrence may enter a penalty review. A payment is never created solely because two sessions or device fingerprints overlap. An overlap is only a security signal. An authorised administrator must review the record, write a reason and confirm the occurrence before the progressive process can advance. This does not replace a fair notice, dispute and correction process.

## Required legal and product review before publication

A qualified Brazilian legal professional and the service owner should approve customer-facing wording covering:
- what each membership includes, its price, billing period, manual renewal and access end date;
- how and when plan changes apply, the exact fee, refund/cancellation handling and treatment of any unused period;
- objective criteria for a simultaneous-use investigation, what information is collected, how a customer is notified, how to dispute a finding, and how a warning or charge may be reversed;
- exact penalty amounts, due dates, payment methods and any lawful consequences of non-payment;
- Stripe checkout disclosures, tax treatment, receipts/invoices, chargebacks, refunds and payment failures;
- privacy disclosures for hashed device/session identifiers, retention, security, access, correction and deletion requests.

Do not activate either policy using example values or this internal note as the policy URL. Publish a separate approved policy on the official Southstabr site first, then record its exact URL and effective date through the restricted administrator control. Do not enable additional plans until the price, features, operational support, tax handling and customer-facing terms have all been checked.

## Operational release gates

- Configure STRIPE_SECRET_KEY as a server-side Neon Function secret. It must not be committed to Git, placed in browser code or pasted into a chat.
- Keep the Stripe webhook endpoint configured to send the Checkout Session events handled by the API, with the existing signing secret stored only server-side.
- Run the API build, backend contract tests, GitHub Actions checks and a controlled Stripe test-mode checkout before enabling sales. Do not use a real customer account for test purchases.
- Confirm that an authorised administrator account exists and has the admin role before relying on review or policy-publication controls. This release does not create or promote an administrator.
- Review the live published Terms of Service and Privacy Notice with counsel. This internal note does not change either public document.

**No automatic penalty, plan-change charge or new plan sale should be enabled until the relevant policy and technical release gates are complete.**


## Verified infrastructure snapshot — 30 December 2026

This snapshot is an operational observation, not a legal approval or a guarantee of future state.

- ACCOUNTS A, B and C contain the same six plan rows, with the same identifiers and entitlement values. Plan changes and commercial policy versions are mirrored across the three shards.
- The three account databases currently report zero users and zero administrator roles. Legacy commercial review controls exist inside the customer dashboard and their backend checks the `admin` role, but there is no independent owner application, owner authentication, MFA, or globally unique owner identity yet. No administrator can sign in.
- Both commercial policy rows remain `draft-unpublished`, with no amount, no customer-facing policy URL, and `enabled=false`. This is intentional. There is no approved plan-change fee or simultaneous-use penalty to publish in this release.
- The active Neon Core API deployment has the Stripe webhook signing secret and legacy Payment Link configuration, but its environment does not contain `STRIPE_SECRET_KEY`. Dynamic Checkout Session creation, new independent charges, and sale-enabling changes therefore remain fail-closed. Do not add this key to Git, browser code, logs or chat.
- The API source and the active Neon deployment are separate release states. A successful GitHub Pages deployment does not prove the latest Core API bundle was deployed to Neon.

## Administrator provisioning — legacy procedure withdrawn

The one-time SQL promotion procedure that previously appeared in this document is **withdrawn and must not be used**. It promoted a normal customer row in a single account shard and did not guarantee one administrator across ACCOUNTS A, B and C. It also made the owner a customer identity, contrary to the revised owner-account requirement.

Do not register a customer and then set `users.role='admin'`. Do not manually promote any account in one or more shards. Do not create an administrator through a public route, and do not rely on a frontend check or a per-shard unique index as a global singleton guarantee.

The revised design requires one owner identity in a central, globally serialized identity store, a database-enforced singleton invariant, a separate administrative authentication and session boundary, mandatory MFA, a protected one-time bootstrap/recovery procedure, and server-side authorization on every administrative endpoint. The owner must not consume a customer subscription, customer seat, product entitlement, or commercial metric. The implementation must be deployed and tested before any owner credential is provisioned.

As of this snapshot there are no account rows from which to verify an owner identity, no global owner identity record, no configured independent owner MFA, and no official custom domain/DNS zone connected for the requested administrative subdomain. No owner account has been created or promoted by this release.

## Cross-shard administration and policies

Plan catalogue edits and published commercial policies are mirrored across ACCOUNTS A, B and C. A policy is enabled only when an administrator supplies its published official policy document, effective date and explicit confirmation that the service owner and qualified legal reviewer have approved it. Pricing is derived from the approved rule: 50% of the destination plan's monthly price for a plan change, or one active-plan monthly price for a contractual penalty; these are not fixed BRL amounts stored in the policy row. If a multi-shard policy commit fails, the new policy version is disabled wherever it became visible; the operation reports failure and no new charge should be issued.

A confirmed occurrence that predates a published policy remains in the review queue. Publishing a policy does not retroactively charge it. An administrator must explicitly review and confirm each occurrence with a reason. If the policy is effective and Stripe API credentials are configured, the system creates the separate penalty charge and hosted Checkout session, then displays it in the account dashboard. If those gates are unavailable, no charge is created. The occurrence is resolved only after the verified payment webhook confirms settlement; failed or expired sessions can be retried against the same charge.


## Implementation and deployment record — 30 December 2026

- Commercial enforcement migration `2026_12_30_001` is installed on ACCOUNTS A, B and C. The new restriction, contest, enforcement-configuration and write-conflict evidence structures are present on all three MAIN databases.
- Finance D1 migration `2026_12_30_001` is installed. The active Finance Worker was updated from `southstabr/moneta` MAIN with per-account write leases and durable cross-session conflict evidence. Its existing D1 binding, authentication secret and encryption secret were preserved.
- Southstabr Core API deployment **71** is active on the Neon MAIN branch (rechecked on 30 December 2026). It includes the current signed write-conflict intake, family-account ownership mapping, contest flow and session-specific revocation logic.
- The latest MONETA CI run passed. The Core bundle workflow passed its backend contract tests and generated the deployed bundle. The public-page/auth/TV regression suite also passed after refreshing the registration stylesheet cache key; live Neon/Finance infrastructure verification passed.
- These deployments do not activate commercial enforcement. The three shards still have no active administrator, no effective published commercial policies, no configured tolerance intervals, no penalty charges and no active restrictions. `STRIPE_SECRET_KEY` remains absent. New plan-change and penalty Checkout Sessions therefore remain fail-closed.
- Membership billing remains the documented one-time 30-day payment with manual renewal. The selected first recurring date is persisted and displayed for plan changes, but this release does not create a Stripe Billing subscription or an automatic bank debit.

- Plan-change charges now record the full initial checkout total in the charge ledger, while retaining the destination-plan amount and 50% fee as separate metadata fields. The dashboard shows the breakdown and the confirmed next monthly payment date.
- Failed or expired penalty checkouts can be retried against the same existing charge. Each confirmed retry uses a distinct provider idempotency attempt; stale webhooks from earlier attempts are ignored. An accepted contest suppresses the retry action.

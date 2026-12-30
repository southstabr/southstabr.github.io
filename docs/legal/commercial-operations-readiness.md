# Commercial operations: legal and release readiness

**Status: internal implementation note. Not a published contract, legal opinion, or customer policy.**

This release adds code and database support for plan changes, one-time checkout, independent charges, reviewable concurrent-session signals, progressive warnings and the account dashboard. The current public catalogue is priced in Brazilian reais. Essential is currently the only plan enabled for purchase. Other listed plans remain unavailable until deliberately enabled by an authorised administrator.

## Billing model currently implemented

Membership payment is a one-time Stripe Checkout payment for 30 days of access, followed by manual renewal. The implementation does not create an automatic recurring debit or a Stripe Billing subscription. The server obtains plan prices from the account database; browser-supplied amounts are never trusted. A verified Stripe webhook is the authority for payment confirmation and membership activation.

A requested plan change is a separate workflow. The existing plan and entitlement remain unchanged until the change-fee Checkout Session has been paid and matched to the account, request, amount and currency by a verified webhook. The current period end is retained; the implementation does not silently prorate, refund the difference or extend the period.

## Fees and penalties

No plan-change fee or penalty amount is defined by this note. Both policy records are seeded disabled and unpublished with no amount. A fee or penalty cannot be issued until an administrator publishes a versioned policy, a positive BRL amount, an official customer-accessible HTTPS document and an effective date. The code requires the policy to be enabled and effective before it creates the charge.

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

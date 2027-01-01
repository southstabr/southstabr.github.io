# Southstabr Core provider and migration reference

**Production backend boundary is now Obsidian.** The old Neon Function `hubapi` was deleted after the Core ingress was deployed and its live health and plan-catalogue checks passed. This repository's `backend/hub-api` directory is retained as a historical source, schema-migration and test reference; it is not a live endpoint and must not be redeployed as a Neon Function. The sections below preserve historical implementation context and are not a live runtime, cookie, payment or deployment contract unless independently confirmed by the current Obsidian and ingress configuration.

## Production request path

Core browser → `southstabr-core-ingress` → signed private Cloudflare Service Binding → `southstabr-obsidian` → Core provider → DIRECTORY / ACCOUNTS A/B/C through the four dedicated Neon roles. No Hyperdrive is used.

Finance browser → `southstabr-finance-ingress` → signed private Service Binding → Obsidian Finance provider → `southstabr_finance_clean` (D1). The old direct-D1 Worker and old D1 database were deleted.

Personal Dictionary stores its content in browser `localStorage`; account identity and area access checks use the shared Core ingress. It does not need its own database.

Only Obsidian owns Neon connection strings, the Finance D1 binding, Finance encryption key, service-signing secrets, Core session assertion secret and Stripe webhook signing secret. The Obsidian Worker is not publicly exposed; the Core and Finance ingress Workers are the public API boundaries.

Stripe's live webhook now targets `https://southstabr-core-ingress.southstabr-api.workers.dev/webhooks/stripe` and is forwarded privately to Obsidian for signature verification and payment-event processing. The old Neon webhook endpoint is disabled. Five existing live Payment Links are configured in Obsidian. Dynamic Stripe API operations requiring `STRIPE_SECRET_KEY` remain unavailable until that secret is installed through a protected channel; the static Payment Link flow does not require exposing it to the browser.

## Runtime and data boundaries

- Runtime: historical Node.js source and tests only. Production request handling runs on the deployed Cloudflare Core/Finance ingress Workers and Obsidian; no Neon Function is deployed.
- Account identity, credentials, sessions, memberships, subscriptions, payments and product permissions live in four Neon projects: `DIRECTORY`, `ACCOUNTS A`, `ACCOUNTS B` and `ACCOUNTS C`.
- `DIRECTORY_DATABASE_URL`, `ACCOUNTS_A_DATABASE_URL`, `ACCOUNTS_B_DATABASE_URL` and `ACCOUNTS_C_DATABASE_URL` remain server-side secrets.
- DIRECTORY assigns each account to a shard. Southstabr Core routes each account request to that shard; A, B and C share the same schema, indexes, functions and plan catalogue. Registration allocation locks only the relevant username and selected shard row; live reservation counts are calculated without locking every shard or recounting every account. Optional max-account and max-pending-reservation caps are enforced when configured; unset caps remain unlimited rather than inventing a capacity number. Each account pool is limited to five PostgreSQL connections per function instance, and DIRECTORY has its own five-connection pool.
- Finance records and encrypted recovery backups live in Cloudflare D1 through the Obsidian Finance provider. Neither Core nor Engine connects directly to D1.
- Personal Dictionary is browser-local only. Its library is stored in the browser's `localStorage`, with user-controlled import and export.
- The fixed Stripe Payment Link URL and ID are non-secret configuration. The Stripe webhook signing secret is a server-side secret. The webhook does not require a Stripe API secret: it verifies the signed event snapshot against the exact live Payment Link, BRL 15.00 amount, payment state and pending Essential order.
- Public Core API ingress: `https://southstabr-core-ingress.southstabr-api.workers.dev/`
- Public Finance API ingress: `https://southstabr-finance-ingress.southstabr-api.workers.dev/`
- Stripe webhook ingress: `https://southstabr-core-ingress.southstabr-api.workers.dev/webhooks/stripe`

Never place environment values in the Pages repository or browser code.

## Payment model

The only plan currently available for purchase is Essential: R$ 15.00, one-time payment, 30 days of access, manual renewal. The four other current plans remain visible in the catalogue but are not purchasable. Family Ultimate is retired and is not part of the public five-plan catalogue.

The registration and renewal endpoints read the plan from PostgreSQL and require both `is_active=true` and `is_purchasable=true`. They additionally require the Essential plan code and the exact BRL 1,500 amount. A browser-supplied price or plan label is never trusted.

A pending payment and its order reference are committed before the checkout URL is returned. The Stripe Payment Link receives a unique `client_reference_id` for that order. The payment directory maps that reference to the correct account shard.

Stripe sends `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired` events to the webhook. Southstabr Core verifies the raw request body against the Stripe-Signature HMAC, then checks the signed live-mode Checkout Session snapshot, Payment Link ID, BRL currency, exact R$ 15.00 amount, payment-intent reference, account order reference and Essential plan record before processing the event idempotently. No browser return parameter or client-supplied status can activate access.

Only a verified paid session activates the account. The entitlement begins at confirmation and ends exactly 30 days later. No recurring debit is created or authorised. Renewals are manually initiated by the account holder.

If a second paid Checkout Session is associated with an already-approved order, it is recorded for manual review and does not extend the membership a second time. Do not use a real customer account for a test purchase.

## Main routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | API and database health |
| GET | `/plans` | Five current plans, purchase availability and server-owned entitlements |
| GET | `/payments/current` | Read the signed-in account's latest Stripe payment |
| POST | `/checkout/create` | Create or resume a pending Essential registration and Payment Link |
| POST | `/auth/login` | Username/password authentication |
| GET | `/auth/me` | Session, membership and product entitlements |
| POST | `/auth/logout` | Revoke the current session |
| POST | `/subscriptions/renew` | Create or resume a one-time manual Essential renewal |
| POST | `/subscriptions/checkout` | Create a server-priced one-time Checkout Session |
| POST | `/subscriptions/change` | Request a plan change, applied only after its separate fee is paid |
| GET | `/commercial/overview` | Account-scoped catalogue, membership, charges, warnings and signals |
| POST | `/commercial/occurrences/review` | Administrator confirms or dismisses a concurrency signal |
| POST | `/commercial/warnings/acknowledge` | Acknowledge an issued warning |
| POST | `/commercial/policies/publish` | Administrator publishes a versioned commercial policy |
| POST | `/commercial/plans/availability` | Administrator controls purchase availability |
| POST | `/commercial/plans/save` | Administrator creates or edits a monthly plan without changing existing subscriptions |
| POST | `/webhooks/stripe` | Verify and process Stripe Checkout events |
| POST | `/access/check` | Central authorization decision for DICTIONARY and FINANCE |
| POST | `/finance/token` | Issue a 120-second HS256 Finance token after checking the current Southstabr Core session and entitlement |
| POST | `/finance/token/verify` | Legacy opaque-token verification during the transition window; new signed tokens are verified locally by Cloudflare |

The browser return URL is not proof of payment. The webhook is the authority for activation. The browser can only read the authenticated account's payment status.

## Session model

Sessions are opaque random values. Only their SHA-256 digests are stored in PostgreSQL. The browser receives a host-only, Secure, HttpOnly, SameSite=None, Partitioned cookie from the API origin. A pending registration receives a short-lived 48-hour session bound to the account that created its checkout. Session records also contain a SHA-256 digest of a random, browser-persistent device identifier sent in `X-Device-ID`. The raw identifier is stored only in browser local storage and is not an authentication credential. User-agent and client IP are separately hashed as review context, not used as device identity. If browser storage is unavailable, device identity remains unset rather than falling back to IP and user-agent. Once the webhook confirms payment, the customer session uses a persistent 400-day rolling idle window. Successful sign-in also creates a persistent 400-day session cookie. Authenticated activity renews the server-side expiry when fewer than 30 days remain; customer sessions have no absolute-age cutoff, so returning customers remain signed in across browser restarts and repeated use. Browser cookie limits and prolonged inactivity beyond the 400-day window can still require sign-in again. Logout revokes the database session and expires the cookie. Account deletion/status changes and targeted security actions can also revoke sessions. This customer policy is separate from the administrator's 30-minute idle and 12-hour absolute session limits.

Historical note: the CHIPS behaviour described here applied to the retired Neon Function origin. Do not use it to infer the current Core ingress cookie behaviour; verify the deployed ingress response and browser policy.

## Security and operational notes

Login errors use the same public response for an unknown username, a wrong password and an inactive account. A dummy Scrypt hash makes the server perform a comparable password-verification operation when the username does not exist. Login failures are rate-limited using a SHA-256 key derived from the normalised username and client address; raw usernames, addresses, passwords and tokens are not stored in the rate-limit table.

Stripe webhook signatures are time-bounded and compared using constant-time byte comparison. Event IDs are deduplicated. The payload is stored as a SHA-256 hash rather than raw customer data. Events with a mismatched order, amount, currency, payment state, plan or Payment Link are recorded for manual review and never grant access.

Historical payment records and directory mappings remain intact for accounting and audit. The database accepts Stripe as the sole provider for new payment, webhook and directory records. Existing historical records are not rewritten or deleted.

## Account and commercial operations

The account catalogue keeps plan prices and purchase availability in PostgreSQL. Current listed BRL prices are Essential R$ 15, Plus R$ 25, Premium R$ 40, Family Premium R$ 55 and Family Advanced R$ 70. Only Essential is currently enabled for purchase. The other four plans remain unavailable until an authorised administrator enables them after commercial, product, tax and support checks.

The current membership model remains a one-time payment for 30 days with manual renewal. This release does not create automatic recurring debits or Stripe Billing subscriptions. New /subscriptions/checkout sessions use server-owned plan prices and Stripe idempotency keys. The legacy Payment Link remains the registration/renewal fallback until the secret Stripe API key is configured. The Stripe API key is server-side only and is not committed to this repository.

A plan change creates a distinct plan_change_requests record and a separate account_charges charge. The existing entitlement remains unchanged until the Stripe webhook verifies the exact paid Checkout Session, amount, currency, order reference and charge metadata. Before applying it, the webhook locks and revalidates the original subscription, its unexpired access period, the request state, and the target plan's active/purchasable state and currency. A delayed paid event can recover a request left in `requested` after a local Checkout error if it is still eligible. If the subscription or plan is no longer eligible, the confirmed payment and event are recorded as `manual_review`; the plan is not changed automatically. The plan update retains the current access end date. No proration or automatic extension is silently applied.

account_session_events records hashed, profile-scoped device-session overlap as a security signal. The device key comes from a random persistent browser identifier; IP and user-agent hashes are contextual evidence only. Missing browser identity does not fall back to an IP/user-agent fingerprint. A signal does not prove profile sharing. Signals require an administrator's documented review. Occurrence counts and warning progression are scoped to the exact profile within its family, not just the family owner. The first three confirmed occurrences per profile produce progressive warnings (levels 1, 2 and 3). A fourth or later confirmed occurrence enters penalty review. A penalty is only created when a versioned, published, effective penalty policy exists; otherwise no amount is charged and no payment is requested.

commercial_policies stores version, BRL amount, official HTTPS policy URL, publication time and effective time. Both plan-change fees and simultaneous-use penalties start disabled and unpublished with no amount. The API rejects a charge request until an enabled, published, effective policy is present. The administrator publication endpoint is not a substitute for legal review: do not publish a policy until its customer-facing terms have been approved and made accessible.

Independent commercial charges are routed through DIRECTORY's account_charge_directory, separately from payment_directory (whose subscription relationship is mandatory). account_charge_events deduplicates Stripe charge webhooks and stores payload hashes, processing state and outcome. Duplicate processed events do not reapply a charge, plan change or penalty resolution.

The dashboard's commercial section reads the account catalogue, current membership, charges, warnings and security signals from /commercial/overview. Administrator controls are exposed only to users.role='admin'. No administrator account is automatically created or promoted by this deployment.

### Deployment requirements and remaining gates

The old Neon Function secret configuration is retired. This historical source file cannot establish which Stripe secrets are currently configured in Obsidian. Verify the live Obsidian secret inventory and payment-provider checks before changing payment availability. Never put secret values in GitHub Pages, browser code, source control, or chat.

No plan-change or penalty amount was invented. The two policies remain disabled until an approved policy URL and amount are published by an administrator. Tax collection, receipt/invoice obligations, chargeback handling, cancellation/refund wording and consumer disclosures must be verified for the intended business model before opening more plans for sale.

The source documents in docs/legal/ are internal drafting and release-readiness material, not final customer-facing legal advice or a replacement for the published Terms and Privacy Notice. Existing legal pages are not silently rewritten by this implementation.

## Product data boundaries

- Finance browser requests obtain a 120-second `finance:readwrite` HS256 token from Southstabr Core. The Cloudflare Worker verifies its signature, issuer, audience, scope, account ID, session ID and expiry locally before accessing D1. New D1 requests do not call Neon for token introspection. Opaque tokens already issued before the rollout remain on a temporary legacy verification path until they expire. The browser never supplies a trusted `user_id`.
- `AUTH_TOKEN_SECRET` is a shared server-side secret configured only in the Neon Southstabr Core function and the Cloudflare Finance Worker. It must be rotated in both places together. The 120-second token lifetime defines the maximum propagation window for session revocation, account suspension and entitlement changes at the Finance edge; payment, subscription and account-management operations continue to revalidate directly against Neon.
- Finance profiles, records and recovery backups are encrypted with AES-256-GCM in D1 and scoped by the authenticated user ID and currency profile.
- Personal Dictionary data remains in browser `localStorage`; Southstabr Core exposes no dictionary-content persistence route.

## Modules

- `modules/registration-flow.mjs`: username registration, pending account records and Stripe Payment Link creation.
- `modules/renewal-flow.mjs`: serialized manual renewal-order creation and Payment Link reuse.
- `modules/commercial-operations.mjs`: server-priced Checkout Sessions, plan changes, independent charge webhooks, policy gates, progressive warning review and concurrency signals.
- `modules/stripe-checkout.mjs`: validated Payment Link URL and unique client reference.
- `modules/payment-flow.mjs`: raw-body signature verification, Checkout event processing and idempotency.
- `modules/payment-status.mjs`: authenticated payment status and session restoration.
- `modules/session-cookie.mjs`: opaque cookie parsing, issuing and revocation.
- `modules/security-identifiers.mjs`: login-rate-limit keys and hashed browser device identifiers.
- `modules/audit-sql.mjs`: typed audit-event SQL.
- `index.mjs`: route wiring, shard routing, session identity, CORS, plans and authorization.

## Database migrations and tests

Apply database migrations in ascending order to ACCOUNTS A and B, and apply the matching DIRECTORY migrations to DIRECTORY. ACCOUNTS C is bootstrapped from backend/hub-api/bootstrap/accounts-c.sql, which contains the same baseline schema and static plan catalogue but no customer, subscription or payment data. The common account, recovery, commercial-identifier, Stripe customer-mapping and account-relationship-integrity migrations 006–008 are then recorded in public.schema_migrations. Migrations `2026_12_29_006_account_relationship_integrity` and `2026_12_29_007_family_history_owner_integrity` require every guest membership to reference a Family owned by the same account owner, restricts guest permissions to `product_access`, requires invitations to belong to a Family owner, and ties warnings, penalty charges and plan-change requests to records owned by the same account. Migration 007 also ties relationship-history rows to the correct Family owner and preserves the audit row if the Family is deleted. Migration 008 adds deferred database triggers so a `family_guest` user cannot exist without a Family membership and a guest membership cannot belong to an individual or Family owner account. Migration `2026_12_28_001` enables only Essential for purchase, keeps the other four plans blocked, retires Family Ultimate from the public catalogue and renames provider-neutral payment uniqueness indexes. It preserves all historical payment rows and webhook records.

From `backend/hub-api`:

- `npm test` runs backend contract and unit tests.
- No deployment bundle is produced from this historical source. Neon Function bundling and publication have been retired.

Never test a live checkout with a real customer account unless the purchase is intentionally authorised.

## Current five-plan catalogue

| Membership | Listed price | Total areas | Family-exclusive areas | Additional invited guests (owner excluded) | Total people incl. owner | Purchase status |
| --- | ---: | ---: | ---: | ---: | --- |
| Essential | R$ 15 | 4 | 0 | 0 | Available |
| Plus | R$ 25 | 10 | 0 | 0 | Blocked |
| Premium | R$ 40 | 30 | 0 | 0 | Blocked |
| Family Premium | R$ 55 | 35 | 5 | 2 | 3 | Blocked |
| Family Advanced | R$ 70 | 35 | 5 | 4 | 5 | Blocked |

The two Family tiers share the same area ceiling: 30 individual areas plus 5 Family-exclusive areas. Family Premium includes 2 invited guests plus the paying owner (3 people total); Family Advanced includes 4 invited guests plus the paying owner (5 people total). The paying owner never consumes a guest place. Area limits are stored in `plan_feature_values` under canonical `CORE` feature keys `areas.total_limit`, `areas.individual_limit` and `areas.family_exclusive_limit`. The `family.extra_guest_accounts` feature mirrors the authoritative `plans.family_seats` value.

The API returns plan features and purchase availability from PostgreSQL. Family invitation creation and acceptance enforce the guest limit from the owner's active plan. Existing subscription rows retain their historical `price_cents` snapshot; new checkouts read the current catalogue price.

## Complimentary membership grants

Southstabr Core can grant time-bounded access without inventing a provider payment. The database records these in `subscription_grants`, while the shared `subscription_has_valid_entitlement(subscription_id)` function recognises either a verified approved payment or a live, non-revoked grant. Product access, profile status, activity tracking and renewal blocking all use that same database rule. A grant does not create a payment row or appear as collected revenue.


The persisted product feature discriminator is `CORE` on both ACCOUNTS A and ACCOUNTS B. Migration `2026_12_28_010` has been applied and verified: each shard contains 21 canonical `CORE` rows and zero legacy `HUB` rows. The active Southstabr Core API deployment retains dual-read compatibility during the rollback window. The old Neon Function slug `hubapi` has been deleted. Its production replacement is the private Obsidian provider behind the Core ingress.


## Account and profile identity

The `users` row is the private account identity: login username, password hash, account type and status. `account_profiles` is a separate one-to-one profile record with a generated `public_profile_id` and an optional display name. The public identifier is safe to share for profile lookup, but it is never accepted as a password, bearer token or session credential. Profile discovery and friend requests are not currently enabled. An insert trigger creates the profile record for every new account, including future Family guests.

## Recovery, occurrence and warning records

The `account_recovery_codes` table stores only SHA-256 digests in `code_hash`; raw recovery codes are never persisted. Recovery codes are generated from cryptographically random 32-byte values and are one-time. `used_at` and `revoked_at` record their lifecycle. A successful password recovery revokes the account's active sessions in both the account shard and DIRECTORY and deletes its Finance access-token grants before completing the password reset. A signed-in user can rotate the recovery code; unused previous codes are revoked.

`account_session_events` records hashed device-session overlap as a security signal, not as proof of misconduct. Only a reviewed signal can become a persistent `account_occurrences` record. Each occurrence is associated with its responsible `owner_user_id` and can retain a related profile, occurrence number (1–4), type, review state, structured context, detection and resolution timestamps, source session event, reviewer and policy version. The `account_warnings` table records the first three warning levels (1–3), the owner and occurrence relationship, applicable policy version, issuance state and acknowledgement timestamp. Occurrence and warning records are distinct from temporary browser messages.

`account_charges` stores independent commercial obligations with their owner, charge type and status, provider, unique idempotency key, amount and currency, provider customer/product/price references, Checkout Session and PaymentIntent references, related occurrence, due time and paid time. `plan_change_requests` separately records the requested subscription and destination plan, fee amount and currency, associated charge and policy, and confirmation/completion state. A plan-change fee is not applied to the subscription until the matching payment is confirmed; an unpaid or cancelled fee request leaves the previous subscription in place and does not create a penalty.

Before a payment can activate access or resolve an additional charge, Southstabr Core reconciles the amount, currency, plan, provider references and confirmation timestamps against the server-owned order and verified provider event. Historical payment rows are retained for accounting and audit; new catalogue values never rewrite a completed transaction.

## Historical payment rows

New Essential registrations and all currently enabled independent charges use the configured Stripe Payment Link and signed webhook flow. Payment records retain their original amount, currency, plan, provider references and confirmation timestamps; later catalogue changes do not rewrite completed transactions. Refunds, reversals and entitlement changes are represented through their own status and audit history.


### Dynamic commercial Checkout

New registrations and member plan checkouts use Stripe-hosted one-time Checkout Sessions when the server-only `STRIPE_SECRET_KEY` is configured. The selected plan price is read from the account database, Checkout creation uses a stable idempotency key, and the session/payment record is persisted before the customer is sent to Stripe. Membership duration remains 30 days with manual renewal; no recurring auto-debit is created. Without the API key, the legacy fixed Payment Link remains limited to the Essential plan. Penalties are never charged from a device-overlap signal: they require a confirmed occurrence, an approved effective policy, an administrator issuance action and a verified Stripe payment webhook.


## Architecture correction: Obsidian is the only identity authority

This directory is historical source and test material, not a second production authentication backend. The intended and active architecture has exactly one identity/session authority: the Obsidian Worker.

All customer, administrator, Finance and area requests that need identity or permission decisions must pass through the approved ingress and private authenticated Service Binding to Obsidian. Obsidian alone verifies passwords, MFA and recovery codes; creates, validates, renews and revokes sessions; reads identity records; and makes authoritative account, family, role and entitlement decisions.

The browser and other repositories are callers only. They may collect credentials and render responses, but must not verify credentials, create independent Southstabr sessions, query identity databases, or trust client-provided roles, account IDs or entitlements. No caller may connect to D1 #7. Only Obsidian receives the `ACCOUNTS_DB` binding.

The PostgreSQL pools and auth/business handlers in this directory are legacy code and migration input. They are not evidence that a second authentication service should remain deployed. Required handlers must be consolidated into Obsidian or reduced to thin authenticated callers before this historical code and its Neon dependencies are retired. Do not deploy this directory as a Neon Function or restore its old database connections.

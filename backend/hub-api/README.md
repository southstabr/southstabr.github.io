# Southstabr Core API

Backend HTTP service for Southstabr Core. The GitHub Pages front end contains no database credentials or payment secrets. Account, checkout, access and payment decisions are made by this Neon Function.

## Runtime and data boundaries

- Runtime: Node.js 24 on Neon Functions.
- Account identity, credentials, sessions, memberships, subscriptions, payments and product permissions live in four Neon projects: `DIRECTORY`, `ACCOUNTS A`, `ACCOUNTS B` and `ACCOUNTS C`.
- `DIRECTORY_DATABASE_URL`, `ACCOUNTS_A_DATABASE_URL`, `ACCOUNTS_B_DATABASE_URL` and `ACCOUNTS_C_DATABASE_URL` remain server-side secrets.
- DIRECTORY assigns each account to a shard. Southstabr Core routes each account request to that shard; A, B and C share the same schema, indexes, functions and plan catalogue. Registration allocation locks only the relevant username and selected shard row; live reservation counts are calculated without locking every shard or recounting every account. Optional max-account and max-pending-reservation caps are enforced when configured; unset caps remain unlimited rather than inventing a capacity number. Each account pool is limited to five PostgreSQL connections per function instance, and DIRECTORY has its own five-connection pool.
- Finance records and encrypted recovery backups live in Cloudflare D1 through the `finance-api` Worker. Neon does not store Finance workspaces.
- Personal Dictionary is browser-local only. Its library is stored in the browser's `localStorage`, with user-controlled import and export.
- The fixed Stripe Payment Link URL and ID are non-secret configuration. The Stripe webhook signing secret is a server-side secret. The webhook does not require a Stripe API secret: it verifies the signed event snapshot against the exact live Payment Link, BRL 15.00 amount, payment state and pending Essential order.
- Public function URL: `https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/`
- Stripe webhook: `https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/webhooks/stripe`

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
| POST | `/webhooks/stripe` | Verify and process Stripe Checkout events |
| POST | `/access/check` | Central authorization decision for DICTIONARY and FINANCE |
| POST | `/finance/token` | Issue a 120-second HS256 Finance token after checking the current Southstabr Core session and entitlement |
| POST | `/finance/token/verify` | Legacy opaque-token verification during the transition window; new signed tokens are verified locally by Cloudflare |

The browser return URL is not proof of payment. The webhook is the authority for activation. The browser can only read the authenticated account's payment status.

## Session model

Sessions are opaque random values. Only their SHA-256 digests are stored in PostgreSQL. The browser receives a host-only, Secure, HttpOnly, SameSite=None, Partitioned cookie from the API origin. A pending registration receives a short-lived 48-hour session bound to the account that created its checkout. Session records also contain SHA-256 digests of the browser user-agent and connection signal, plus a combined device key; raw values are not stored in those session metadata fields. Once the webhook confirms payment, the session is extended to a 30-day rolling idle window. Successful sign-in also creates a 30-day session. Authenticated activity renews that idle window, but every session has a hard 90-day lifetime from its original creation. Logout revokes the database session and expires the cookie.

The cookie uses CHIPS partitioning because the Pages origin and Neon Function origin differ. A browser that blocks the session cookie can still have its payment confirmed by the server, but must sign in manually afterwards.

## Security and operational notes

Login errors use the same public response for an unknown username, a wrong password and an inactive account. A dummy Scrypt hash makes the server perform a comparable password-verification operation when the username does not exist. Login failures are rate-limited using a SHA-256 key derived from the normalised username and client address; raw usernames, addresses, passwords and tokens are not stored in the rate-limit table.

Stripe webhook signatures are time-bounded and compared using constant-time byte comparison. Event IDs are deduplicated. The payload is stored as a SHA-256 hash rather than raw customer data. Events with a mismatched order, amount, currency, payment state, plan or Payment Link are recorded for manual review and never grant access.

Historical payment records and directory mappings remain intact for accounting and audit. The database accepts Stripe as the sole provider for new payment, webhook and directory records. Existing historical records are not rewritten or deleted.

## Account and commercial foundation

users.account_type distinguishes individual, family_owner and family_guest. Family owners and guests are linked through account_families and account_memberships; guests receive only the product_access permission by default. account_relationship_history records invitations, joins and removals. A guest remains a guest account and does not inherit the owner's billing or administrative permissions.

account_occurrences, account_warnings and account_session_events prepare the four-level simultaneous-profile-use process. account_charges is separate from membership payments, and distinguishes plan_change_fee, penalty and other independent charges. plan_change_requests stores the previous and requested plan, fee state and charge relationship. account_charge_events deduplicates future Stripe webhook events by provider and event ID. These tables are preparation only: detection, warning issuance, penalty assessment and plan-change fee checkout are not operational in this release.

Plan-change fees are conditional: no payment means no plan change, and no separate penalty is created. A penalty, if later applied under a published policy, remains a separate Southstabr charge and is not a direct bank debit. No amount, due date or restriction is defined in this backend release.

Stripe customer, product and price identifiers have dedicated nullable fields and a billing_customers mapping. billing_currencies enables BRL and leaves CAD/USD disabled until commercial prices and payment configuration are approved. The current Essential checkout remains a one-time BRL 15.00 Payment Link; the additional charge tables do not alter that live flow. The webhook stores the Stripe customer, product and price IDs against the confirmed payment.

Account recovery uses one-time random codes. Only SHA-256 digests are stored in account_recovery_codes; reset revokes all sessions and related Finance access tokens. The full code is shown once and may be rotated from a signed-in session.

## Product data boundaries

- Finance browser requests obtain a 120-second `finance:readwrite` HS256 token from Southstabr Core. The Cloudflare Worker verifies its signature, issuer, audience, scope, account ID, session ID and expiry locally before accessing D1. New D1 requests do not call Neon for token introspection. Opaque tokens already issued before the rollout remain on a temporary legacy verification path until they expire. The browser never supplies a trusted `user_id`.
- `AUTH_TOKEN_SECRET` is a shared server-side secret configured only in the Neon Southstabr Core function and the Cloudflare Finance Worker. It must be rotated in both places together. The 120-second token lifetime defines the maximum propagation window for session revocation, account suspension and entitlement changes at the Finance edge; payment, subscription and account-management operations continue to revalidate directly against Neon.
- Finance profiles, records and recovery backups are encrypted with AES-256-GCM in D1 and scoped by the authenticated user ID and currency profile.
- Personal Dictionary data remains in browser `localStorage`; Southstabr Core exposes no dictionary-content persistence route.

## Modules

- `modules/registration-flow.mjs`: username registration, pending account records and Stripe Payment Link creation.
- `modules/renewal-flow.mjs`: serialized manual renewal-order creation and Payment Link reuse.
- `modules/stripe-checkout.mjs`: validated Payment Link URL and unique client reference.
- `modules/payment-flow.mjs`: raw-body signature verification, Checkout event processing and idempotency.
- `modules/payment-status.mjs`: authenticated payment status and session restoration.
- `modules/session-cookie.mjs`: opaque cookie parsing, issuing and revocation.
- `modules/security-identifiers.mjs`: login-rate-limit keys.
- `modules/audit-sql.mjs`: typed audit-event SQL.
- `index.mjs`: route wiring, shard routing, session identity, CORS, plans and authorization.

## Database migrations and tests

Apply database migrations in ascending order to ACCOUNTS A and B, and apply the matching DIRECTORY migrations to DIRECTORY. ACCOUNTS C is bootstrapped from backend/hub-api/bootstrap/accounts-c.sql, which contains the same baseline schema and static plan catalogue but no customer, subscription or payment data. The common account, recovery, commercial-identifier, Stripe customer-mapping and account-relationship-integrity migrations 006–008 are then recorded in public.schema_migrations. Migrations `2026_12_29_006_account_relationship_integrity` and `2026_12_29_007_family_history_owner_integrity` require every guest membership to reference a Family owned by the same account owner, restricts guest permissions to `product_access`, requires invitations to belong to a Family owner, and ties warnings, penalty charges and plan-change requests to records owned by the same account. Migration 007 also ties relationship-history rows to the correct Family owner and preserves the audit row if the Family is deleted. Migration 008 adds deferred database triggers so a `family_guest` user cannot exist without a Family membership and a guest membership cannot belong to an individual or Family owner account. Migration `2026_12_28_001` enables only Essential for purchase, keeps the other four plans blocked, retires Family Ultimate from the public catalogue and renames provider-neutral payment uniqueness indexes. It preserves all historical payment rows and webhook records.

From `backend/hub-api`:

- `npm test` runs backend contract and unit tests.
- `npm run build` produces the deployable bundle in `dist/index.mjs`.

Never test a live checkout with a real customer account unless the purchase is intentionally authorised.

## Current five-plan catalogue

| Membership | Listed price | Total areas | Family-exclusive areas | Invited guests | Purchase status |
| --- | ---: | ---: | ---: | ---: | --- |
| Essential | R$ 15 | 4 | 0 | 0 | Available |
| Plus | R$ 25 | 10 | 0 | 0 | Blocked |
| Premium | R$ 40 | 30 | 0 | 0 | Blocked |
| Family Premium | R$ 55 | 35 | 5 | 2 | Blocked |
| Family Advanced | R$ 70 | 35 | 5 | 4 | Blocked |

The two Family tiers share the same area ceiling: 30 individual areas plus 5 Family-exclusive areas. Guest limits are additional to the account owner. Area limits are stored in `plan_feature_values` under canonical `CORE` feature keys `areas.total_limit`, `areas.individual_limit` and `areas.family_exclusive_limit`. The `family.extra_guest_accounts` feature mirrors the authoritative `plans.family_seats` value.

The API returns plan features and purchase availability from PostgreSQL. Family invitation creation and acceptance enforce the guest limit from the owner's active plan. Existing subscription rows retain their historical `price_cents` snapshot; new checkouts read the current catalogue price.

## Complimentary membership grants

Southstabr Core can grant time-bounded access without inventing a provider payment. The database records these in `subscription_grants`, while the shared `subscription_has_valid_entitlement(subscription_id)` function recognises either a verified approved payment or a live, non-revoked grant. Product access, profile status, activity tracking and renewal blocking all use that same database rule. A grant does not create a payment row or appear as collected revenue.


The persisted product feature discriminator is `CORE` on both ACCOUNTS A and ACCOUNTS B. Migration `2026_12_28_010` has been applied and verified: each shard contains 21 canonical `CORE` rows and zero legacy `HUB` rows. The active Southstabr Core API deployment retains dual-read compatibility during the rollback window. The Neon function's permanent URL slug remains `hubapi`, while its display name is `Southstabr Core API`.


## Account and profile identity

The `users` row is the private account identity: login username, password hash, account type and status. `account_profiles` is a separate one-to-one profile record with a generated `public_profile_id` and an optional display name. The public identifier is safe to share for profile lookup, but it is never accepted as a password, bearer token or session credential. Profile discovery and friend requests are not currently enabled. An insert trigger creates the profile record for every new account, including future Family guests.

## Historical payment rows

New Essential registrations and all currently enabled independent charges use the configured Stripe Payment Link and signed webhook flow. Payment records retain their original amount, currency, plan, provider references and confirmation timestamps; later catalogue changes do not rewrite completed transactions. Refunds, reversals and entitlement changes are represented through their own status and audit history.

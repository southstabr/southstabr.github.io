# SOUTHSTAR HUB API

Backend HTTP service for SOUTHSTAR HUB. The GitHub Pages front end contains no database credentials or InfinitePay secrets. All account, checkout, access and payment decisions are made by this Neon Function.

## Runtime

- Runtime: Node.js 24 on Neon Functions.
- Account identity, credentials, sessions, memberships, subscriptions, payments and product permissions live in three Neon projects: `DIRECTORY`, `ACCOUNTS A` and `ACCOUNTS B`.
- `DIRECTORY_DATABASE_URL`, `ACCOUNTS_A_DATABASE_URL` and `ACCOUNTS_B_DATABASE_URL` use dedicated runtime roles and remain server-side secrets.
- The DIRECTORY assigns each account to one shard. The HUB routes each account request to that shard; A and B share the same schema and plan catalogue.
- Finance records and encrypted recovery backups live in Cloudflare D1 through the `finance-api` Worker. Neon does not store Finance workspaces.
- Personal Dictionary is browser-local only. Its library is stored in the browser's `localStorage`, with user-controlled import and export; it is not synchronised to Neon or D1.
- Required payment configuration: `INFINITEPAY_API_KEY` (secret) and `INFINITEPAY_HANDLE` (configuration).
- Public function URL: `https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/`
- InfinitePay webhook: `https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/webhooks/infinitepay`

Never place environment values in the Pages repository or browser code.

## Main routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | API and database health |
| GET | `/plans` | Active plans and server-owned prices |
| GET | `/payments/current` | Read the signed-in account's payment and ten-minute deadline |
| POST | `/checkout/create` | Create or resume a pending username registration and a unique checkout |
| POST | `/auth/login` | Username/password authentication |
| GET | `/auth/me` | Session, membership and product entitlements |
| POST | `/auth/logout` | Revoke the current session |
| POST | `/subscriptions/renew` | Create or resume a one-time manual renewal checkout |
| POST | `/payments/verify` | Independently verify the payment and finish a browser session |
| POST | `/webhooks/infinitepay` | Receive and deduplicate provider events |
| POST | `/access/check` | Central authorization decision for DICTIONARY and FINANCE |
| POST | `/finance/token` | Issue a short-lived Finance-only token after checking the account session and entitlement |
| POST | `/finance/token/verify` | Verify a Finance token and its current account entitlement

The payment return parameters are never treated as proof. The server calls InfinitePay `payment_check` and checks the order, transaction, invoice slug and original `amount` against the saved payment. The browser's checkout-session cookie must match the account before the return can sign the browser in.

## Session model

Sessions are opaque random values. Only their SHA-256 digests are stored in PostgreSQL. The browser receives a host-only, `Secure`, `HttpOnly`, `SameSite=None`, `Partitioned` cookie from the API origin. A pending registration receives a short-lived 48-hour session bound to the account that created its checkout. Once payment is verified in that browser, the same session is extended to a 30-day rolling idle window. Successful sign-in also creates a 30-day session. Authenticated activity renews that idle window, but every session has a hard 90-day lifetime from its original creation. After 90 days the user must sign in again. Logout revokes the database session and expires the cookie.

The cookie uses CHIPS partitioning because the Pages origin and Neon Function origin differ. The browser must support partitioned cookies and credentialed CORS. A browser that blocks the session cookie can still have its payment confirmed by the server, but must sign in manually afterwards.

## Security and payment-event limitations

Login errors use the same public response for an unknown username, a wrong password, and an inactive account. A dummy Scrypt hash makes the server perform a comparable password-verification operation when the username does not exist. Login failures are rate-limited using a SHA-256 key derived from the normalized username and client address; raw usernames, addresses, passwords and tokens are not stored in the rate-limit table.

The InfinitePay webhook is unsigned. Positive `paid` / `settled` notifications are confirmed independently through `payment_check` before activation. Negative `refunded`, `canceled`, and `payment_failed` notifications are recorded in `payment_events` as `manual_review`; they do not automatically alter payment or entitlement state. The documented `payment_check` response exposes `paid: true/false`, but `paid: false` is not a specific, independently verifiable refund status. A refund or cancellation therefore requires a separate operator review before access is revoked.

## Registration and payment invariants

1. The browser sends a plan ID, not a price.
2. The server reads the current plan and price from PostgreSQL.
3. The pending user, subscription and payment order are written in one database transaction before calling InfinitePay.
4. The saved amount and order NSU are reused if a registration request is retried.
5. An attempt claim prevents concurrent duplicate link creation.
6. The returned checkout URL and invoice slug are stored before the browser is redirected.
7. Every new checkout receives one immutable ten-minute deadline. Retries reuse the same order and provider link; reopening a checkout never resets its clock.
8. An existing ten-minute provider link is reused only while its original deadline remains live. A legacy link with a longer lifetime, or multiple live links for one account, blocks new checkout creation until the earlier links expire or are disabled by the provider. InfinitePay does not support shortening or cancelling a created Checkout API link; its original `valid_until` remains authoritative.
9. Renewal creation is serialized by locking the account row, preventing concurrent tabs from creating overlapping active payment orders.
10. Only a valid `payment_check` result can approve a payment.
11. Webhook event IDs are deduplicated. The event payload is stored as a hash, not raw customer data.
12. Ambiguous negative events go to manual review. A notification alone never revokes access.
13. A provider-confirmed payment is honoured even if confirmation arrives just after the local expiry transition, so the HUB does not discard a captured payment.

InfinitePay's Checkout API creates one-time payments. Monthly memberships are renewed manually; this implementation does not claim to provide automatic recurring collection.

Every new checkout explicitly sends `options.require_delivery_address: false` and omits both `address` and `customer`; no delivery address or customer contact details are requested by SOUTHSTAR HUB. InfinitePay may still require its own contact and one-time verification step, which the Checkout API does not let the merchant remove. Existing checkout URLs created before this configuration change cannot be retroactively modified; a fresh checkout link is required.

InfinitePay's Checkout API always leaves credit card available. `payment_methods_enabled: ["pix"]` explicitly enables Pix; it does not disable the provider's card option. The customer can use Pix from any Brazilian bank or supported app by scanning the provider-hosted QR Code or copying its Pix code.

## Product data boundaries

- Finance browser requests obtain a short-lived `finance:readwrite` token from the HUB. The Cloudflare `finance-api` Worker verifies that token against the HUB before accessing D1. The browser never supplies a trusted `user_id`.
- Finance profiles, records and recovery backups are encrypted with AES-256-GCM in D1 and scoped by the authenticated user ID and currency profile.
- Personal Dictionary data remains in browser `localStorage`; the HUB exposes no dictionary-content persistence route.
- The former legacy content database endpoint was unavailable during the live health check. Its connection secret has been removed from the active Neon Function, and no current API route uses it. The remote endpoint itself was not deleted; any historical records there must be audited separately before any removal.

## Modules

- `modules/registration-flow.mjs`: username registration, transactional pending records, checkout claim and link creation.
- `modules/payment-flow.mjs`: `payment_check`, browser return, webhook event processing and idempotency.
- `modules/payment-status.mjs`: authenticated payment status, deadline reconciliation and session restoration.
- `modules/payment-window.mjs`: shared ten-minute checkout policy, legacy-window classifier and retry-claim interval.
- `modules/renewal-flow.mjs`: serialized renewal-order creation and provider-link reuse.
- `modules/session-cookie.mjs`: opaque cookie parsing, issuing and revocation.
- `modules/security-identifiers.mjs`: login-rate-limit keys and webhook event identifiers.
- `modules/checkout-payload.mjs`: validated InfinitePay one-time checkout payload.
- `modules/audit-sql.mjs`: typed audit-event SQL.
- `index.mjs`: route wiring, session identity, CORS, plans, authorization and renewal.

## Database migrations and tests

Apply database migrations in ascending order. Account schema migrations are recorded in `public.schema_migrations`. The current migration set is `2026_12_25_001` (payment-event and login-attempt support), `2026_12_25_002` (explicit expired-payment state), `2026_12_25_003` (time-bounded subscription grants), `2026_12_26_001` (the six-tier plan catalogue), `2026_12_26_002` (account-wide interface-language preference), and `2026_12_26_003` (account-wide light/dark theme preference). The content database keeps document schema versions and revisions in `content_documents` and `content_document_revisions`; these are data-format and concurrency history, not product implementation versions.

**Migration-ledger reconciliation:** on 2026-12-26, the `users.preferred_language` and `users.preferred_language_updated_at` columns and the locale check constraint were verified in the Accounts database. The matching `2026_12_26_002` entry had been missing from `public.schema_migrations`; it was reconciled with a metadata-only row at `2026-12-26T21:33:13.406Z`. Its description explicitly records that the original application time was not available. No `ALTER TABLE` statements were rerun and no user records were changed. Future automation must continue to check actual schema state before applying migrations.

From `backend/hub-api`:

- `npm test` runs the backend contract/unit tests.
- `npm run build` produces the deployable bundle in `dist/index.mjs`.

Never test a live checkout with a real customer account unless the purchase is intentionally authorised. InfinitePay does not provide a payment sandbox for this Checkout API.


## Membership catalogue and entitlements

The public `/plans` endpoint reads prices, guest capacity and area entitlements from PostgreSQL. It does not calculate or hardcode plan prices in the browser.

| Membership | Monthly price | Total areas | Family-exclusive areas | Additional guests |
| --- | ---: | ---: | ---: | ---: |
| Essential | R$ 15 | 4 | 0 | 0 |
| Start | R$ 25 | 10 | 0 | 0 |
| Professional | R$ 40 | 30 | 0 | 0 |
| Family Essential | R$ 45 | 35 | 5 | 1 |
| Family Advanced | R$ 50 | 35 | 5 | 2 |
| Family Ultimate | R$ 65 | 35 | 5 | 5 |

The three Family tiers share the same area ceiling: 30 individual areas plus 5 Family-exclusive areas. Their invited-guest limits are additional to the account owner. Area limits are stored in `plan_feature_values` under `HUB` feature keys `areas.total_limit`, `areas.individual_limit`, and `areas.family_exclusive_limit`. The `family.extra_guest_accounts` feature mirrors the authoritative `plans.family_seats` value.

The API returns these features in each plan object, in the authenticated `/auth/me` subscription object, and in successful `/access/check` decisions as `entitlements`. Family invitation creation and acceptance enforce the guest limit from the owner's active plan. Existing subscription rows retain their historical `price_cents` snapshot; new checkouts and renewals read the current catalogue price.

## Complimentary membership grants

The HUB can grant time-bounded access without inventing a provider payment. The database records these in `subscription_grants`, while the shared `subscription_has_valid_entitlement(subscription_id)` function recognises either a verified approved payment or a live, non-revoked grant. Product access, profile status, activity tracking, and renewal blocking all use that same database rule. A grant does not create a payment row or appear as collected revenue.

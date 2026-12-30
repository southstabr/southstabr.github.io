# Southstabr account foundation

Last updated: 30 December 2026

## Service boundaries
- Neon DIRECTORY owns routing, session and invitation directories, payment-order routing and shard reservations.
- Neon ACCOUNTS A, B and C each own the complete account schema and static catalogue. Customer data remains in its assigned shard.
- Cloudflare Finance Worker and D1 remain authoritative for Finance workspace data. Personal Dictionary remains browser-local.
- Stripe remains the live checkout provider for the Essential membership.

## Shard allocation
Registration locks only a normalized username and one selected shard row. Load uses committed account counts plus unexpired reservations, weighted by shard capacity. Optional max_accounts and max_pending_reservations values are enforced when configured; unset caps remain unlimited. The Core API uses a five-connection pool per account shard and a separate five-connection DIRECTORY pool. This avoids locking every shard for each registration.

ACCOUNTS C is a separate Neon project with a single MAIN branch. Its bootstrap file is a schema/catalogue snapshot with no customer, session, subscription or payment data. The live Core API deployment now has the ACCOUNTS_C_DATABASE_URL binding, DIRECTORY marks C enabled, and the live `/health` response verifies A, B and C as connected with three active shards. This state was rechecked on 30 December 2026.

## Account and Family model
users.account_type distinguishes individual, family_owner and family_guest. Family owners have account_families rows; guests have account_memberships with family_id, owner, guest role and product_access permissions. Relationship changes are audited. Guests do not inherit billing or administrative authority. The live `/health` endpoint now checks the 006 migration and its family/permission constraints on A, B and C before reporting the account infrastructure as ready. Migrations `2026_12_29_006_account_relationship_integrity`, `2026_12_29_007_family_history_owner_integrity` and `2026_12_29_008_family_guest_account_invariant` now enforce a non-null Family link, verifies that the membership owner matches the Family owner, and limits guest permissions to `product_access`. Invitations require an existing Family owner. Warning and penalty records must reference occurrences belonging to the same owner, and plan-change requests must reference a subscription belonging to the same user.

## Sessions and recovery
Cookies carry opaque random tokens with Secure, HttpOnly and SameSite attributes. The database stores token digests, expiry, revocation, last-seen and hashed device signals. These signals do not establish identity or precise location. One-time recovery codes are random, shown once and stored only as SHA-256 digests. Recovery changes the password and revokes sessions and related Finance tokens.

## Account and profile identity

The account identifier is internal to the account service. Each account also receives a separate random public profile identifier, stored in `account_profiles`; it can be shared for future profile lookup but is never used as a password, session token or proof of authentication. An optional display name is stored separately from the login username. Profile discovery and friend requests are not currently operational.

## Commercial model
New Essential registrations use a one-time BRL 15.00 Stripe Payment Link for 30 days, manually renewed. Stripe webhook signatures, event deduplication and server-side activation remain authoritative. Stripe customer/product/price identifiers are retained on payment records. billing_currencies enables BRL; CAD and USD remain disabled until configured.

Independent account_charges distinguish plan_change_fee and penalty. plan_change_requests store the requested change and fee state. account_occurrences, account_warnings and account_session_events prepare the four-level warning sequence. These features are not operational in Part 1. A declined or unpaid plan-change fee leaves the previous plan in place and creates no penalty. A future penalty is a separate Southstabr charge, not a direct bank debit. No amount, due date or restriction is invented.

## Deployment
The three account shards are active in the deployed Core API and were verified on 30 December 2026.

1. ACCOUNTS A, B and C each report the same 24 account-schema migrations, 34 public tables, 328 columns, 404 constraints, 108 indexes, 7 triggers and 4 public-schema functions.
2. DIRECTORY reports A, B and C as enabled. The live Core API health check reports all three account databases and DIRECTORY connected, with three active shards.
3. The three shards have zero current account/session/family/payment rows. DIRECTORY has one stale reservation row for shard A whose status remains `pending` even though its `expires_at` has elapsed. The allocator excludes it from live reservations by checking both status and expiry, so it does not consume capacity. The denormalised `shard_registry.reserved_count` currently still reports 1 for A and is advisory rather than an allocation input; it is refreshed when that shard is next allocated.
4. Finance remains isolated in the single provisioned Cloudflare D1 database `southstabr_finance`; account, session and Family data remain in Neon. No additional D1 databases are defined by the current repository architecture.
5. Stripe Payment Link and webhook configuration are present. Dynamic Checkout requires the separate server-side `STRIPE_SECRET_KEY`, which is not currently configured; production checkout must stay blocked rather than issue an unverified payment URL.
6. Keep plan-change fees and warning/penalty enforcement disabled until the corresponding amounts, warning intervals and policy documents are approved, published and effective.
7. Run the live registration, authentication, recovery, Family, checkout/webhook and Finance-boundary smoke tests after each deployment.


## Persisted data contract
- DIRECTORY stores shard registration, weights and connection limits, normalized account-to-shard routing, pending registration reservations, and session/invitation/payment routing metadata. It does not store product Finance ledgers.
- Each ACCOUNTS shard stores the account identity (username and normalized username, password hash, status, role and account type), legal acceptance versions, opaque session-token digests and expiry/revocation metadata, device-signal hashes, recovery-code digests, subscription and plan state, payment provider/order/transaction references, checkout URL and amount/currency/status, and the account audit trail.
- Family data is separated into owner records, guest memberships, invitations, permissions and relationship history. The history foreign key also verifies that the Family belongs to the recorded owner while preserving the audit row if that Family is later deleted. Deferred database triggers enforce the two-way rule that every `family_guest` user has a Family membership and every guest membership belongs to a `family_guest` user. A guest membership requires a Family ID and the same owner ID as that Family. Guest permissions are restricted to `product_access`.
- Commercial extensions are separate records: plan-change requests, independent charges, provider events, occurrences, warnings and session events. Owner-matching foreign keys prevent a charge, warning or plan change from being attached to another account's records.
- Stripe owns card entry and payment processing. Southstabr stores transaction references, status, amount and currency, not full card numbers or card security codes.
- Cloudflare D1 stores Finance workspace records and its own audit, backup, staging and synchronization data. Those records are not copied into Neon.

## Query and load strategy
- The Core API keeps module-scope pools with a maximum of five connections per account shard and a separate five-connection DIRECTORY pool. Idle connections are released after 10 seconds; connection acquisition times out after 8 seconds.
- Authenticated session-to-shard resolution uses a per-instance cache with a 10-second TTL and a 5,000-entry ceiling. Logout and password-reset flows invalidate the local entry. Identity, permissions, entitlement and payment decisions remain server-authoritative.
- The browser coalesces duplicate identity requests and keeps a successful identity snapshot for 5 seconds. The Dashboard refreshes membership state at a 60-second interval while visible, rather than continuously querying the account database.
- Payment confirmation starts with an immediate status request, then backs off from 5 seconds by a factor of 1.7 up to 60 seconds. Polling pauses while the tab is hidden and the user can request a manual status check.
- Health checks are diagnostic calls, not a per-keystroke or per-authentication dependency. The Dashboard may request one health snapshot when it loads, and CI monitoring checks it independently; ordinary login and profile requests do not probe every database. Finance D1 is accessed by Finance operations through the Cloudflare Worker, not by the Southstabr login and account-registration pages.
- Current Neon diagnostics found no active locks or long-running queries. The account schemas remain small. Query-level call counts and latency percentiles were not collected because `pg_stat_statements` is not enabled; no extension was installed just to collect those metrics.
- Per-shard hard caps for total accounts and pending reservations remain unset. The router supports them, but setting arbitrary values without measured workload and compute limits would create an unjustified registration ceiling. The current safeguards are weighted allocation, reservation accounting, per-shard pool limits and server-side validation.

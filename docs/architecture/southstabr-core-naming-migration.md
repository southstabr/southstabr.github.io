# Southstabr Core naming and compatibility plan

Status: staged migration in progress  
Canonical public service name: **Southstabr Core**  
Public product brand: **Southstabr**

## Scope and meaning

Southstabr Core is the central account and service-coordination layer for identity, authenticated sessions, account preferences, plan catalogue, entitlements, checkout coordination, payment confirmation and product access decisions. It is a service name, not a new legal entity or a claim about the operator's legal identity.

The public website, Terms of Service, Privacy Notice, account, registration, dashboard and renewal copy now use **Southstabr** for the brand and **Southstabr Core** when referring to the central service.

## Completed, non-breaking changes

- Replaced the public legal-document references to the former HUB label with Southstabr Core.
- Standardised the public brand spelling to Southstabr on the homepage and the account, registration, dashboard and renewal page surfaces touched in this pass.
- Added `assets/js/shared/core-api.js` as the canonical browser API client, exporting `CORE_API_BASE`, `coreRequest`, `CoreRequestError` and `clearCoreIdentitySnapshot`.
- Migrated the account, dashboard, registration, renewal and language-runtime consumers to the canonical module.
- Kept `assets/js/shared/hub-api.js` as a compatibility re-export for older callers.
- Exposed `window.SouthstabrCoreAPI` as the canonical browser API object and retained `window.SouthstarHubAPI` as a temporary compatibility alias.
- Updated public API response wording to Southstabr Core.

## Audited legacy identifiers deliberately retained

| Existing identifier | Why it remains for now | Required migration before removal |
|---|---|---|
| Neon function slug `hubapi` and its `*-hubapi.compute...` endpoint | The deployed browser client and existing integrations address this exact endpoint. A blind rename would interrupt account, payment and product access. | Deploy and health-check a second Core endpoint, migrate clients, monitor old traffic, then retire the old function only after the compatibility window. |
| Repository path `backend/hub-api/` and workflow/build references | Build and deployment automation currently targets this source path and produces the deployed function bundle. | Move source and workflow paths together, verify the generated bundle and deployment target, and keep a compatibility deployment until the new endpoint is live. |
| Cookie `__Host-southstar_hub_session` | Renaming it without dual-cookie handling would sign out existing sessions and could break in-flight checkout returns. | Implement dual-read/controlled dual-write, preserve server-side session hashes, verify revocation and expiry, then expire the old cookie after the longest supported session lifetime. |
| Database product code `HUB` | It is a persisted discriminator used in plan-feature queries, not merely a label. | A reversible transactional data migration on ACCOUNTS A and B to `CORE` is prepared in `2026_12_28_010_core_product_code_accounts.sql`. The API now reads both values during rollout. Apply only after the compatible bundle is deployed, verify counts and feature reads, and keep the reverse `CORE` to `HUB` update as the rollback. |
| Finance-token issuer `southstabr-hub` | Existing signed tokens and validators may depend on this issuer. Changing it immediately could reject valid in-flight tokens. | Accept both issuers during a bounded token-lifetime window, issue only the new issuer, observe old-token expiry, then remove the legacy issuer. |
| Language-runtime product key `hub` | This is an internal product selector shared with the language runtime, not a customer-facing name. | Rename only with a coordinated producer/consumer migration and contract tests. |
| Storage, preference and cross-tab event keys beginning `southstar.` | These keys are persisted in browsers and are read across pages. Renaming them without fallback reads would discard saved preferences or break cross-tab notifications. | Add dual-read and one-way migration, preserve old-key fallback for a defined period, and remove only after telemetry and tests show no legacy consumers. |
| Legacy error code `hub_request_failed` | Error codes are machine-readable contracts and may be consumed outside this repository. | Introduce the new code with a compatibility mapping before retiring the old value. |

## Safe migration sequence for infrastructure and data

1. Inventory all callers, deployment workflows, environment variables, database objects, browser storage keys, token validators and external integrations.
2. Take verified backups and record current function, schema and data versions. Never drop or recreate a database for a naming change.
3. Deploy the new Core endpoint alongside the old endpoint using the same tested source and secrets. Verify health, authentication, session revocation, registration, Stripe checkout, signed webhooks, renewals, family membership routing and Finance token issuance.
4. Switch first-party clients to the Core endpoint while keeping the old endpoint available. Observe both endpoints and preserve a rollback switch.
5. Migrate persisted database discriminators transactionally with old/new compatibility reads. Validate row counts, constraints, plan features and entitlement results on DIRECTORY, ACCOUNTS A and ACCOUNTS B. The `CORE` product-code migration is prepared for both account shards; DIRECTORY has no corresponding product-feature table.
6. Introduce token-issuer and cookie compatibility before changing their canonical values. Wait at least the maximum lifetime of any legacy token/session before removing fallback support.
7. Remove old aliases only after logs, contract tests and production smoke tests show no remaining consumers.

## Explicit non-goals in this pass

No Neon function slug, endpoint hostname, cookie name, JWT issuer, database table, column, schema, browser-storage key or deployment source path is destructively renamed in this visual/legal pass. Those changes require the staged compatibility rollout above. The persisted product code is the exception: its non-destructive transactional migration is prepared, with dual-read compatibility deployed before applying it.

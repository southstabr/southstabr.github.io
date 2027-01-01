# Southstabr trust boundary

This repository is a customer-facing interface, not an identity, session, payment or account-data authority.

All identity and protected-operation requests use the shared Core client at `assets/js/shared/core-api.js`, which calls the public Core ingress. The ingress forwards through a private authenticated Cloudflare Service Binding to Obsidian. Obsidian is the only authority for credentials, MFA, customer/admin sessions, recovery, account status, family membership, roles, entitlements, checkout creation, payment state and Stripe webhook verification.

Browser code may retain only non-sensitive presentation preferences and coordination hints. Examples include theme/language preference, layout preference and a non-secret random device identifier used as a security signal. Such values are not credentials or proof of authorisation. Session cookies must remain Secure, HttpOnly, host-only and managed by the ingress/Obsidian flow. Never place passwords, tokens, session identifiers, recovery codes, MFA material, payment secrets, personal account records or financial records in ordinary JavaScript-readable cookies or localStorage.

Finance data requests go through the Finance ingress and then Obsidian's Finance provider. The browser and Engine repository do not receive a D1 binding. The old `backend/finance-api` entrypoint is now a fail-closed HTTP 410 stub; it must not be deployed.

The historical `backend/hub-api` source is retained for migration tests/reference only. It is not a production identity service and must never be deployed as a parallel backend. Required operations must be consolidated into Obsidian or exposed as thin authenticated callers.

The current Obsidian Core provider still uses Neon for account identity storage. The single-authority request path exists, but the Neon-to-D1 #7 data/provider migration and production cutover are not complete. Do not describe the system as Neon-free until that migration and acceptance suite pass.

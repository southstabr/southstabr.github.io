# Development

## Validation

- API and front-end contract tests: `backend/hub-api/tests/`
- Browser checks: `tests/browser-smoke.mjs`

The static site is published through GitHub Pages. The Southstabr Core API and database-backed services are deployed separately.

All changes and publication use the `main` branch.


## Obsidian authority and client boundaries

All customer identity, authentication, session, recovery, family, administrator, entitlement, checkout and payment-confirmation decisions are owned by Obsidian. Browser applications call the shared Core ingress; the ingress forwards to Obsidian over a private signed Service Binding. Finance data operations also pass through the Finance ingress to Obsidian. No browser or area repository receives identity D1 bindings or performs local credential verification.

The old `backend/finance-api` entrypoint is a retired HTTP 410 stub. The historical `backend/hub-api` source is retained for migration tests and reference only; it is not a production service and must not be deployed as a parallel identity backend. The current Obsidian account provider still uses Neon pending the D1 #7 migration, so the database cutover is not complete.

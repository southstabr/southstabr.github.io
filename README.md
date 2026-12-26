# SOUTHSTABR

The official public entry point and account hub for SOUTHSTABR.

## Public routes

- `/` — institutional home page and account entry points
- `/dashboard/` — authenticated product, activity and membership overview
- `/account/` — sign-in and verified payment-return handling
- `/register/` — account registration and live membership selection
- `/privacy/` — privacy notice
- `/terms/` — terms of service
- `/renewal/` — membership renewal flow

The public pages share a visual foundation while keeping layouts specific to their tasks. Privacy and Terms remain document-led; account creation and sign-in keep their own interaction patterns; the dashboard prioritises account and product information.

## Front-end structure

- `assets/css/system/foundation.css` — brand tokens, typography, focus and global primitives
- `assets/css/system/home.css` — institutional home page
- `assets/css/system/dashboard.css` — authenticated HUB workspace
- `assets/css/system/legal.css` — legal-document presentation
- `assets/css/system/access.css` — sign-in, registration and payment-return surfaces
- `assets/css/system/responsive.css` — shared breakpoint and handheld behaviour
- `assets/js/shared/language-runtime.js` — language detection, selection and persistence
- `assets/js/shared/language-catalogs.js` — shared and product-specific translations
- `assets/js/shared/auth-routing.js` — public-route session guard
- `assets/js/shared/hub-api.js` — authenticated HUB API client

The visual layer does not own authentication, payment, subscription or data rules. Those contracts remain in the existing page modules and `backend/hub-api/`.

## Languages

The interface supports:

- Português do Brasil (`pt-BR`)
- English (Canada) (`en-CA`)
- Español (Argentina) (`es-AR`)

Language preference is handled by the shared runtime and, for authenticated accounts, synchronised through the HUB preference endpoint.

## Validation

- `backend/hub-api/tests/` — API and front-end contract tests
- `tests/browser-smoke.mjs` — browser-level route, authentication, plan-selection and responsive checks

The static site is published through GitHub Pages. The HUB API and database-backed services are deployed separately.

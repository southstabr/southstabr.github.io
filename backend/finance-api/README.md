# Retired legacy Finance Worker

**Do not deploy this directory.** The previous Finance Worker implementation has been replaced by the current Finance ingress in the Obsidian repository.

Production request path:

`Finance browser → Obsidian Core API (/finance/token) → Finance ingress → private signed Service Binding → Obsidian → Finance D1 #1`

Obsidian owns the Southstabr identity/session decision, account and entitlement checks, signed Finance assertion, and Finance data operations. The Finance ingress is a transport and request-shaping boundary only; it does not authenticate users or access D1. D1 #1 is bound to Obsidian, not to this Pages repository or the browser.

The old implementation referenced a retired Neon Function for token verification and contained a local signed-token verification fallback. That code has been removed from this legacy entrypoint so an accidental redeployment fails closed with HTTP 410 instead of restoring an independent identity path.

Do not add secrets, database bindings, credentials, token verification, or payment logic here. All changes use `main`.

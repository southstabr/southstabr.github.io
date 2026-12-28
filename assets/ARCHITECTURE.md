# SOUTHSTABR presentation architecture

The homepage separates essential structure from optional presentation extensions.

## Responsibility map

- `assets/css/system/foundation.css`: shared site-wide foundations, accessibility defaults, focus states, theme tokens and reduced-motion baseline.
- `assets/css/system/home-essential.css`: always-loaded homepage layout, navigation, content, actions, product cards and legal footer. It remains usable without JavaScript or optional styles.
- `assets/css/extensions/home-experience.css`: rich-preview stylesheet entry point, requested only when the preview is selected. Its smaller modules are imported in cascade order.
- `assets/css/extensions/home-directory.css`: optional cards-presentation enhancement. It loads only the ambient and shared showcase-composition layers; the directory remains usable without it.
- Extension style modules: `home-preview-frame.css`, `home-atmosphere.css`, `home-layout.css`, `home-adaptive-states.css`, `home-content-theme.css`, `home-product-samples.css`, `home-device-composition.css` and `home-showcase-composition.css`.
- `assets/js/system/centralizer.mjs`: generic engine that measures space, scores costs and priorities, enforces groups/dependencies/compatibility and toggles registered targets.
- `assets/js/system/home-presentation.mjs`: homepage catalogue of alternatives, groups, costs, priorities, minimum dimensions, dependencies and stylesheet requirements.
- `assets/js/system/home-experience.js`: homepage behaviour only: scroll actions, accessible tabs, pointer enhancement and reversible reveal animation.
- `assets/js/global-compatibility.js`: existing shared language, theme, authentication and physical-device compatibility services. It remains independent.

## Extension contract

Register a group with `centralizer.registerGroup(id, options)`, then register each presentation with `centralizer.registerExtension(definition)`. Definitions support `id`, `group`, `priority`, `min`, `cost` (including inline and block spacing), `target`, `requires`, `requiresAny`, `conflictsWith`, `compatibleWith`, `replaces`, `stylesheet`, `focusFallback` and an optional `when(context)` predicate.

All dimensions are CSS pixels. Cost includes the extension's estimated width/height and its surrounding inline/block spacing. Minimum dimensions and compatibility are hard constraints; priority ranks viable candidates. Exclusive groups select at most one extension. Non-exclusive groups respect `maxActive`. A switch margin helps retain the current viable presentation near a selection boundary.

The `product-showcase` group is exclusive. The product cards are the essential fallback and remain available without JavaScript or if preview styling fails. The preview and cards share the same hero region and are never displayed together.

Extension targets remain mounted and are toggled with the native `hidden` property, preserving their DOM and component state. The Essential CSS is never disabled.

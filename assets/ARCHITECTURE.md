# SOUTHSTABR presentation architecture

This document describes the homepage's Essential CSS, optional Extensions CSS and local Centralizer. The engine is generic; the extension catalogue and presentation rules belong to each page that uses it.

## Responsibility map

- `assets/css/system/foundation.css`: shared site-wide foundations, accessibility defaults, focus states, theme tokens and reduced-motion baseline.
- `assets/css/system/responsive.css`: shared responsive rules for the existing site routes.
- `assets/css/essential/home.css`: always-loaded homepage structure, navigation, typography, themes, actions, product cards and legal links. It remains usable without JavaScript or extension styles.
- `assets/css/extensions/home-experience.css`: lazily loaded interactive-preview styles, split into focused modules.
- `assets/css/extensions/home-directory.css`: optional enhancement for the product-card presentation. The cards retain their essential styling.
- `assets/js/centralizer/registry.mjs`: registration and validation of groups and extensions.
- `assets/js/centralizer/rules.mjs`: identifier validation, dimension checks, scoring and desktop-expansion rules.
- `assets/js/centralizer/evaluator.mjs`: pure selection, dependencies, conflicts, compatibility and stability margins.
- `assets/js/centralizer/observer.mjs`: resize, viewport, language, theme, device-profile and font-readiness observation.
- `assets/js/centralizer/centralizer.mjs`: browser lifecycle, geometry measurements, lazy stylesheet loading and application of selections.
- `assets/js/system/home-presentation.mjs`: SOUTHSTABR-specific catalogue. It owns this homepage's extension groups, priorities and costs.
- `assets/js/system/home-experience.js`: homepage behaviour only: scroll actions, accessible tabs, pointer enhancement and reversible reveal animation.
- `assets/js/global-compatibility.js`: existing shared language, theme, authentication and physical-device compatibility services. It remains independent.

## Group and extension contract

A group identifier is one uppercase letter from A to Z. An extension identifier starts with its group letter and a number, such as `A1` or `B1`. Groups are created only when they have real extensions. A letter has no universal meaning; only the individual page catalogue defines its local rules.

Register each group before its extensions with `centralizer.registerGroup(letter, options)`, then register each item with `centralizer.registerExtension(definition)`. The registry rejects duplicate identifiers, invalid letters, extensions assigned to unregistered groups and extension IDs that do not match their group.

Extension definitions support:

- `id`, `group`, `target` and `priority`.
- `informationValue` and `legibility`, each scored from 0 to 100.
- `min` and `cost`, including estimated inline and block spacing.
- `requires`, `requiresAny`, `conflictsWith`, `compatibleWith` and `replaces`.
- `measureFrom` for a separately measured area such as the footer.
- `cost.region` and `cost.parent` for regional load accounting and nested enhancements.
- `stylesheet`, `stylesheetRequired`, `focusFallback` and an optional `when(context)` predicate.

All dimensions are CSS pixels. Minimum dimensions, runtime availability and catalogue conditions are hard constraints. Every group includes an explicit empty option. Exclusive groups select at most one extension; non-exclusive groups respect `maxActive`. The evaluator compares complete cross-group combinations and validates dependencies and conflicts after combination generation. A switch margin is applied only to groups whose selections would change, using the smallest applicable margin; unrelated groups cannot make another group's choice artificially sticky. The previous complete composition is retained only when it remains viable and its score remains within that margin. Exact score ties are resolved by lower estimated area, then higher legibility, then descending extension identifier as a final deterministic rule.

## SOUTHSTABR's current tables

| Group | Extension | Local responsibility | Selection rule |
|---|---|---|---|
| A | A1 | Complete interactive product preview | Competes with A2 |
| A | A2 | Four product information cards | Competes with A1; the cards themselves remain Essential when Group A is empty |
| B | B1 | Copyright line | Optional; only shown when it fits beside both legal links |
| C | C1 | Secondary Learning and Games preview tabs | Requires A1 |
| D | D1 | Preview orbit and sparkle details | Requires A1; low-priority decoration |

Groups E through Z are not created because this homepage has no extensions registered for them.

## Failure handling and stability

Essential markup and CSS are never disabled. Extension targets remain mounted and are toggled with the native `hidden` property, preserving their component state. Extension stylesheets are loaded only when selected. A failed stylesheet is marked unavailable for the page session and is not retried in a loop. A required stylesheet excludes only its own extension; an optional enhancement stylesheet such as A2's may fail while its Essential card markup and CSS remain selectable.

The Centralizer measures the hero region and footer separately. It observes region and footer geometry with `ResizeObserver`, global theme/language/device attributes with `MutationObserver`, viewport events and font readiness. Evaluations are coalesced with animation frames. Selection hysteresis reduces unnecessary switching near a layout boundary.

## Footer hierarchy

Privacy Notice and Terms of Service are Essential links. B1 is the optional copyright. The Centralizer compares the footer's inner width with single-line measurements of the current translated legal links and copyright, plus the footer's actual inline gap and a 56px measurement safety margin. If all three cannot fit on one row with that margin, B1 stays hidden. It writes `data-copyright-state="visible"` or `data-copyright-state="hidden"` on the footer. Essential CSS uses that explicit state to keep the links right-aligned beside the copyright, or centred as a group when the copyright is absent. The legal links may wrap onto separate lines without clipping or losing access. A later resize or language change can reactivate B1.

## Desktop expansion

The Centralizer calculates a desktop-only scale from 1.0 at 1280 CSS pixels to a hard cap of 1.2 at 1920 CSS pixels. Tablet, handheld and unknown device profiles remain at 1.0. The value is applied only by the homepage's optional desktop-expansion stylesheet; it is not a global zoom.

## Verification

The pure evaluator and registration rules are covered by `tests/centralizer.test.mjs`. The existing homepage browser smoke suite remains in `tests/browser-smoke.mjs`; viewport regression checks are included in the Centralizer selection tests.


## Conditional footer state contract

- The footer starts with `data-copyright-state="hidden"`, matching the initially hidden B1 markup before JavaScript runs.
- After each successful selection, the Centralizer writes the actual B1 state to the footer element.
- Essential CSS owns all legal-link alignment. With B1 visible, the copyright stays left and legal links stay right. With B1 hidden, the legal-link group is centred and no copyright slot is reserved.
- Optional extension stylesheets must not override footer layout or positioning.
- The four product directory tiles remain Essential content and are not candidates for removal by compact presentation rules.


## Footer ownership audit

All footer layout, spacing, alignment, and legal-link interaction styles live in `assets/css/essential/home.css`. Preview, layout, atmosphere, and content-theme extensions do not style `.site-footer`, `.footer-links`, `.footer-copy`, or `.footer-link`. This prevents a lazily loaded extension from overriding the conditional Essential footer state.


## Compact preview content preservation

The four preview tabs (Dictionary, Finance, Learning, and Games) remain available at compact widths. Group C1 is eligible from a 280px content region; container queries arrange tabs into two columns where needed. Compact styling may omit secondary labels and decorative artwork, but it does not hide product navigation.


## Centralizer decision model

The evaluator is a pure, deterministic global-composition search. Each registered group contributes an option set containing every eligible extension choice plus an explicit empty choice. Exclusive groups generate at most one selected extension; non-exclusive groups generate compatible subsets up to their configured `maxActive`. Dependencies and conflicts are checked against the completed cross-group combination, not against registration order.

### Candidate feasibility and scoring

Hard minimum width and height constraints, runtime availability, catalogue conditions and dependency contracts remove invalid choices before scoring. The default quality floor is 42/100 and can be configured per group with `minScore`.

The default score is a weighted mean of six independently reported metrics:

| Metric | Weight | Meaning |
| --- | ---: | --- |
| Spatial fit | 34% | Fit of required width, height and area in the observed region |
| Information value | 20% | Useful information provided by the extension |
| Legibility | 18% | Readability and usable interaction |
| Space efficiency | 14% | Useful content relative to the estimated occupied area |
| Priority | 8% | Local catalogue priority, capped at 100 |
| Composition integrity | 6% | Penalty for spatial deficits and pressure on the layout |

Weights are configurable per group or extension and normalized before use. Group A uses a local profile of 34% spatial fit, 22% information, 16% legibility, 12% efficiency, 10% priority and 6% composition integrity, with a 2-point switch margin. A hidden alternative uses its validated catalogue estimate; the footer copyright uses measured footer text width and the observed footer region. The region dimensions come from live DOM geometry, not a viewport breakpoint.

After candidate scoring, the evaluator estimates combined area load per region. Nested enhancements may declare `cost.parent` so their footprint is not counted twice when their parent is selected. Such child extensions contribute zero additional parent-selection score by default (`cost.scoreWeight` can explicitly opt into a fractional contribution); this prevents a parent with more decorative or dependent submodules from winning merely by accumulating extra votes. A composition that pushes a candidate below its group's quality floor is rejected.

### Stability, validation and diagnostics

The current complete combination is retained only when it remains feasible and its score is within the largest configured group `switchMargin` of the new winner. A hard minimum, failed condition, dependency failure or runtime disable always overrides hysteresis.

After applying a choice, the browser adapter checks essential hero and footer visibility, product-content fallback, region overflow and selected extension bounds. A failed composition gets at most two geometry-scoped recovery passes; the lowest-priority implicated extension is suppressed first, then the remaining implicated choices. The Essential directory remains the safe product-content fallback.

Enable the audit view by setting `data-centralizer-audit="true"` on the root element or by adding `?centralizerAudit=1` to the homepage URL. The page then exposes `window.__SOUTHSTABR_CENTRALIZER__.getDiagnostics()` and writes real candidate scores, measured/estimated costs, group outcomes, the six highest-ranked complete combinations, combination totals and validation results to the browser console. No diagnostic panel or external evaluator is added to the public interface.

The former forced `fallbackId` / `essentialFallback` behaviour is not part of selection. Group A may be empty; its four product destinations remain available through the Essential product directory.

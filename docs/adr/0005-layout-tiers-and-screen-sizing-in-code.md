# ADR 0005: Responsive tiers and scope-screen sizing are computed in TypeScript, not with rem media queries

Status: accepted (G3 approved; amended after review and QA: minimum in rem; amended again for D-L1 and the content floor 64 x 45 rem; amended for #64: one text size)
Date: 2026-11-21
Issue: none (requested directly by the human)

## Context
`design.md` 3.2 specifies tiers in rem. This ADR was written for an in-app text scale that changed the root font size,
which media queries in `em` or `rem` do not follow. #64 removed that setting: the root font size is the webview default
(16 px). The decision stands for its other reasons: the drawer and keyboard behaviour (`M` opens the drawer only in W3)
need the tier in TypeScript, and the scope screen must be the largest 10:8 rectangle in its stage with a minimum size
(3.3), where the Graph needs its integer device-pixel size anyway for crisp lines (8.5).

## Decision
1. A pure function `layoutTierFor(widthPx, heightPx)` in `app/layout` returns `{ width: 'w1'|'w2'|'w3'|'scroll', height }`
   (height: item 4) using the thresholds of design 3.2. The thresholds are in rem; the module converts with one constant,
   1 rem = 16 px. A `layoutTier` store is fed by a `ViewportSource` (injected: a `ResizeObserver` adapter in production, a
   fake in tests) and re-evaluates when the size changes. The main-window shell sets `data-width-tier` and
   `data-height-tier` on its root; CSS selects on those attributes. Thresholds live only in the TypeScript module.
2. A pure function `fitScreen(stage)` in `ui/graph` returns the 10:8 rectangle (width limited:
   `min(stageW, 1.25 x stageH)`), clamped to the minimum. **Everything it takes and returns is CSS px.** The scope-screen
   minimum of design 3.3 (32 x 25.6 rem) is the constant `SCREEN_MINIMUM_PX` (512 x 410, height rounded up) beside it.
   `ScopeStage` sets the result as the screen's width and height. No CSS container units, no `aspect-ratio` reliance.
   A stage smaller than the minimum does not shrink the screen: the stage scrolls as a safety net and the design's
   collapse order is the primary mechanism.
3. **Content floor 64 x 45 rem** (design 3.2, AC-L1 to AC-L3) and **Tauri window minimum 1024 x 720 logical px** (human
   decision D-L1; equals the floor, so the window cannot be dragged into vertical
   scrolling). The earlier 1024 x 576 minimum and 64 x 36 rem floor are superseded. Width 1024 is tier W3; W1 begins at 90 rem.
   Below the floor (width < 64 rem or height < 45 rem: a display smaller than it, or a window manager that ignores the minimum)
   the region between toolbar and status bar scrolls and the toolbar and status bar stay pinned (the `scroll` tier).
4. **Height tiers are a table of two columns, owned by `app/layout`**, not a single list: the height a layout needs depends on
   whether the dock is one row (W1, W2) or wrapped to two rows (W3, scroll). `layoutTierFor` returns
   `{ width: 'w1'|'w2'|'w3'|'scroll', height: 'h1'|'h2'|'h3'|'h4'|'scroll' }`. `h4` is collapse step 7 of design 3.2 (dock groups as
   tabs) and `height: 'scroll'` is below 45 rem. The thresholds are provisional until calibrated by measurement
   (implementation spec 11.10 holds the values, arithmetic and the recording rule). A calibrated threshold is the measured
   height the configuration needs, plus 0.25 rem, rounded up to 0.25 rem. If the measured need of the last configuration
   (`h4`) exceeds 45 rem, the floor height must rise (design 3.2 allows up to 48 rem = 768 px) and that is a new human decision;
   nobody lowers the screen minimum.

## Alternatives considered
- **CSS `@media (min-width: 90em)`**: simplest, and correct with one text size, but the tier is still needed in
  TypeScript, so thresholds would live in two places. Rejected.
- **Container queries on the app frame with rem thresholds**: no JavaScript for layout, but requires WebKitGTK 2.40 or
  newer, still needs the tier in TypeScript for the drawer, and the 10:8 fit needs container units too (`cqh`).

## Consequences
- The tier logic is a unit-testable pure function (the table in design 3.2 becomes a test table).
- CSS contains the layout per tier but not the thresholds.
- A flash of the wrong tier on first paint is avoided by evaluating synchronously before mounting.
- Window height below 45 rem is now a scroll case for height too (before: tier `h3`); tests and CSS that assumed `h3` at the bottom change.
- Q-E14 is answered: no dependency on rem media queries or container units in WebKitGTK.

# Memory: designer

Rules: workflow section 5. Canonical token values: `docs/design-prototype/tokens.css`.

## Human preferences
- Engineering tool, not web app: dense, precise, front-panel logic. No cards, gradients, big radii, decorative whitespace. Dark theme only.
- Do not over-design per-range UI; ask engineering, show progress only. Human reviews icons and copy closely (no placeholders; single phrases without dots).
- No "unverified" markers anywhere (removed in #50).

## Decisions
- Tokens `--ss-<category>-<role>[-variant][-state]`. Colour is never the only cue. Run = green, Stop #f2766f.
- Rejected: rotary knobs (use Stepper), modals during acquisition (use TaskPanel/Banner/Toast; the calibration dialog is the human's exception), heat-map persistence (age in opacity only), banner for alias warnings (badges).
- Run/Stop is one toggle labelled with the action plus a state chip.
- Contrast: `border-subtle/border/border-strong` are decorative; control boundaries use `color-border-control` (>= 3:1). Quote measured contrast.
- Programmatic-focus targets (tabindex=-1) show no ring. Dialog focus goes to the step heading, never the primary button.
- Graticule lines are 1 device pixel.
- One fixed text size, no in-app text scale or Settings button (#64); OS display scale is the only enlargement.

## Lessons
- Human wants one tooltip implementation (`ui/Tooltip`, rich content by snippet), not look-alikes; never a `title` hint. Rules: `docs/design-system/tooltip.md` (#66).
- Specify presentation only; never assert hardware or computation rules; flag them under "Questions for engineering / PM", cite PRD 5.2 and IDs, label prototype numbers as placeholders. Time cursors are relative to samples, not the trigger.
- Every gesture needs target, effect, feedback and the cannot-apply result; every component given/when/then criteria.
- Anything new on screen must also be specified for the PNG screenshot.
- Layout: window tiers by rem width and height, content floor 64x45 rem (below it scrolls), screen locked 10:8, never clipped (design.md 3.2).
- Prototypes: link `docs/design-prototype` css relatively, generate from index.html with a scratch script, avoid generic class names (`.ok`, `.sw`), use `minmax(0,1fr)` in grids.
- Screenshots: `google-chrome --headless=new --no-sandbox --disable-gpu --window-size=W,H --screenshot=out.png file://...`.
- Gutter items must fit the stage padding including label and focus ring, at position 0, 50, 100 % and with a width-limited as well as a height-limited screen. Measure layout bugs in a browser (temporary Playwright config on spare ports, CSS injected to try the fix).
- Changing vertical space around the graph changes height tiers: current thresholds are in `app/layout/layout-tier.ts` and layout-calibration.md (measured with the Pulse trigger), and `MainWindow.svelte` hard-codes the stage minimum. Check code, not only design.md.

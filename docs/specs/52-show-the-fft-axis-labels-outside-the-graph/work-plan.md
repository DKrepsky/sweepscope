# Work plan: FFT axis labels (#52), internal

Read with [implementation-spec.md](implementation-spec.md), [design-spec.md](design-spec.md) and [AxisLabels](../../design-system/axis-labels.md). Branch `feat/52-show-the-fft-axis-labels-outside-the-graph`. All paths below are under `frontend/src/`. Commits stay local until G4.

## WP1 (developer-1), BDD tests included. Done: 598d98b (including `docs/design-prototype/tokens.css`, accepted)

| Area | Files | Work |
|---|---|---|
| Token | `design-system/tokens.css`, `tokens.generated.ts` | add `--ss-size-gutter-axis: 4rem`; regenerate, do not hand-edit |
| Component | `ui/axis-labels/{AxisLabels.svelte, axis-label.ts, AxisLabels.test.ts}` (new, no barrel) | per `axis-labels.md` |
| Graph | `ui/graph/{graph-frame.ts, graticule.ts, canvas-2d-renderer.ts, xy-and-breaks.test.ts}` | remove `Tick`, `ticksX/Y`, `GraticuleTicks`, `drawTickLabels`, `anchor`, `within`; graticule redraw key is size and ratio only; replace the "tick labels" tests with "no text on the graticule" |
| Stage | `pages/main-window/{ScopeStage.svelte, ScopeStage.views.test.ts}` | see below |
| Screenshot | `ui/screenshot/{screenshot-layout.ts, draw-screenshot.ts, index.ts, draw-screenshot.test.ts}` | see below |
| Composer | `pages/main-window/{compose-screenshot.ts, compose-screenshot.test.ts}` | `axisLabels` from `graph.ticksY` (left) and `graph.ticksX` (bottom) only when `graph.view === 'fft'` |
| Gallery | `pages/gallery/ScopeSections.svelte` | move the ticked `Graph` example to `AxisLabels` in both gutters, with room reserved |

### Component
- Root fills its host (the gutter), `pointer-events: none`, `aria-hidden="true"`. Each label is absolute, `white-space: nowrap`.
- `left`: `inset-inline-end: var(--ss-space-4)`, `inset-block-end: at%`, shifted by half its height (first and last included).
- `bottom`: `inset-block-start: var(--ss-space-1)`, `inset-inline-start: at%`, shifted 0, -50 % or -100 % by `bottomAnchor(at)`.
- Look: `font-mono`, tabular figures, `font-size-xs`, `line-height-tight`, `color-text-muted`, no background.

### Stage
- Add a class on `.stage` when `view === 'fft'`: `padding-inline: var(--ss-size-gutter-axis)`. Top and bottom unchanged.
- Drop `ticksX/Y` from the `GraphFrame` built here.
- `gutterLeft` / `gutterBottom`: render `AxisLabels` when `view === 'fft'`, also with a `problem` note (labels stay). `groundMarkers` is already empty in FFT; `xGround` is XY only.
- Do not dim the labels when frozen or disconnected.

### Screenshot
- Constants in `screenshot-layout.ts` (CSS px, independent of text scale): gutter 64, gap below graph 24, level gap 8, frequency gap 2, text 11.
- `ScreenshotContent` gets an optional flag for the labels. With it: `graph.x = MARGIN + 64`, picture width 992, table starts 24 below the graph. Header, table, notes stay at x 24, width 880. Without it: byte-for-byte today's geometry (`e2e/screenshot.spec.ts` must pass unchanged).
- Draw after the graph, with the plain `ratio` transform, outside the `inWindow` proxy: `MONO`, 11 px, `color-text-muted`. Level: right-aligned at `graph.x - 8`, middle at `graph.y + (1 - at) * height`. Frequency: top at `graph.y + height + 2` (the existing `text` helper uses a middle baseline, so add half the line height), alignment from `bottomAnchor`.

## Done when
`npm` lint, stylelint, format, typecheck, unit tests and the existing e2e suite pass, the architecture check passes, and the generated token file is clean.

## Handoff to QA (after WP1)
E2e: alignment of label centres against grid-line fractions of the screen box; no clipping or overlap at 1024x720 and text scale 100 to 200 %, with a `+10 dBV` top label, Linear `87.5 mV` and `12.5 MHz` texts fed through the fake client; the peak marker at bin 0 clears the level labels; a click in a gutter places no marker; Yt and XY screen position and padding as before; PNG in FFT at pixel ratios 1 to 2. The mock model has empty ticks, so use a client-fed spectrum state.

## Addendum packages (spec addendum; start after G3)
WP2 and WP3 have disjoint files and can run in parallel. Same branch; use separate worktrees if they run at the same time. Paths from the repository root. Update this plan if decision 1 is declined (drop the math header line).

### WP2 PNG matches the screen (developer-1)
Files: `frontend/src/pages/main-window/{compose-screenshot.ts, compose-screenshot.test.ts}`, `frontend/src/ui/screenshot/**`, `frontend/src/app/main-window/types.ts` (comment only), `frontend/src/pages/main-window/{ScopeStage.svelte, trace-state.ts}` (new helper).

- Graph part of the spec: pass `math` and `xy` from the graph model; `dots` only when `view === 'yt'`.
- Dimming: move the rule in `ScopeStage.svelte` (`empty` stays `empty`, else `dimmed` gives `frozen`, else `live`) into `trace-state.ts` and use it in both the stage and the composer. The `Frozen` label still follows `graph.state`. Test stopped and disconnected.
- `view` other than `yt`: no `triggerMarkers`, no `cursors`, no `Time` line, no `Cursors` line. Roll is `view === 'yt'` and stays as today.
- `tags`: from `graph.tags` with id `xy-y` and `xy-x` only; colour `color-ch{channel}`. Draw as the `.tag` style in `ScopeStage.svelte` (11 px, overlay background, small radius, border and text in the channel colour, `space-3` from the corner). `fft`, persistence and `No signal` tags are not drawn. Without data or with an XY problem the model has no tags and no trace; nothing else to do.
- Math header line: `model.math.chip` after the channel lines, only when `graph.math` is set.
- `types.ts`: replace "Labels inside the frame ..." with a comment saying these are axis labels shown outside the frame, `at` from the left or the bottom.

Done when: the addendum test rows for XY, math, FFT, Yt and dimming pass; `e2e/screenshot.spec.ts` passes unchanged.

### WP3 Frequency labels and micro (developer-2)
Frequency labels, files `backend/features/spectrum/{src/state.rs, tests/module.rs}`:
- `ticks_x` is empty when `record` is `None`; `ticks_x()` in `axis.rs` is unchanged. Test the initial state and a frame without channel data.

Micro, files:
- `backend/libs/engineering-format/{src/scale.rs, tests/golden.tsv, tests/golden_measurement.tsv, tests/golden.rs}`; the `.tsv` files are also read by the TypeScript tests, so both formatters change in one commit.
- `frontend/src/app/formatting/formatting.ts`.
- Remove the now redundant replacements in `backend/features/acquisition/src/domain/pulse.rs` and `frontend/src/app/main-window/select-trigger.ts`.
- Expected texts in tests: `backend/features/acquisition/tests/**`, `backend/features/calibration/tests/**`, `backend/libs/measurements/tests/**` if affected, `frontend/src` tests and `app/instrument/test-data.ts` except the files WP2 owns. Change outputs only; inputs typed as `500 us` stay as they are.
- `parse.rs` is unchanged; add a `µs` case to `parse_seconds.rs` if missing.
- Search again for hand-written `us`/`uV` display texts and for formatted values under `text-transform: uppercase` or `.ss-caps`; report any hit.

Done when: `cargo test`, clippy, fmt, frontend lint, typecheck and tests pass, and generated files are unchanged.

### Handoff to QA (after WP2 and WP3)
PNG in Yt, roll, XY and FFT with math, cursors and Dots set; stopped (not dimmed) and disconnected (dimmed) PNG against the screen; FFT before the first capture, on screen and PNG; `µ` in cursors, pulse width, readouts, measurements and PNG; typing `500 us` still works; CSV, setup and recording files unchanged. E2e specs that assert `us` on formatted values (`m2-measure.spec.ts` unit pattern) are QA's to update. From developer-1: at 200 % text in a 1024x720 browser viewport the screen exceeds the stage in Yt and FFT alike; judge the label criterion against the content floor and OS scale.

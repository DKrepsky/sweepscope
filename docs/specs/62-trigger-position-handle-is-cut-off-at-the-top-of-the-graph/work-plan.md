# Work plan (#62)

One package (WP1, `developer-1`) on `fix/62-trigger-position-handle-is-cut-off-at-the-top-of-the-graph`. Not split: tokens, stage, marker and tier values only verify together.

## Files
| File | Change |
|---|---|
| `frontend/src/design-system/tokens.css`, `docs/design-prototype/tokens.css` | add `--ss-size-gutter-marker: 2rem`, `--ss-size-gutter-marker-bottom: 1.5rem`, `--ss-size-gutter-level: 8.5rem` |
| `frontend/src/design-system/tokens.generated.ts` | regenerate (`node tools/gen-tokens.mjs`) |
| `frontend/src/ui/graph/Graph.svelte` | gutter boxes: left and top `gutter-marker`, right `gutter-level`, bottom `gutter-marker-bottom` |
| `frontend/src/ui/marker/Marker.svelte` (+ test) | see Marker |
| `frontend/src/pages/main-window/ScopeStage.svelte` (+ tests) | see Stage |
| `frontend/src/pages/main-window/MainWindow.svelte` | stage minimum = screen minimum + 3.5 rem; fix the comment |
| `frontend/src/app/layout/layout-tier.ts` (+ test) | wide h1 51.25, h2 50; narrow h1 63.75, h2 61.25, h3 54; floor 45 |
| `frontend/e2e/tiers.spec.ts` | heights: wide 820/819/800/799; narrow 1020/1019/980/979/864/863; at 125 % 1275/1274/1225/1224/1080/1079; Pulse rows; comments |
| `frontend/e2e/marker-gutters.spec.ts` (new) | see Tests |
| `docs/specs/scaffold-and-design-system/layout-calibration.md` | append a #62 section: new values, verification, known limit (h4 Trigger tab about 42 px edge, 103 px Pulse; replace with measured values) |
| `backend/features/acquisition/src/domain/model.rs`, `instrument.rs`, a domain test | see Level rounding |

`docs/design.md` is already updated by the designer; commit it with the change.

## Marker
- Derive one flag from `shown` (so it follows drag and nudge): horizontal axis `shown > 0.5`, vertical axis `shown < 0.5`. Expose it as a class.
- Trigger position tag: use the default vertical centring (drop the top alignment); right of the box, or left of it (`inset-inline-end: 100%`, start `auto`) when flagged. The peak marker tag does not change.
- Reason tooltip:

| Handle | Horizontal | Vertical |
|---|---|---|
| trigger position | left edges; right edges when flagged | below (as today) |
| X ground | same as trigger position | above (`inset-block: auto 100%`) |
| trigger level | right edge on the box right edge | below; above when flagged |
| Y ground (left gutter) | left edge on the box left edge (remove the right alignment) | below; above when flagged |

- X ground: `padding-block: var(--ss-space-2)` (box 32 x 24 px).

## Stage
- Grid columns `minmax(gutter-marker, 1fr) auto minmax(gutter-level, 1fr)`, screen in column 2. This centres the screen and moves it left only when the right track would fall under the minimum.
- Vertical padding: `gutter-marker` top, `gutter-marker-bottom` bottom; no horizontal padding; screen stays vertically centred.
- FFT (`.axis-labels`): both side minimums are `size-gutter-axis`.
- Size measurement: add an `aria-hidden`, invisible, `pointer-events: none` element, absolute in the (relative) stage, inset by the four gutters of the current view. The `ResizeObserver` watches it instead of the stage. Its inset must follow the same values as the tracks and padding (FFT: 4 rem sides). Define them once as local custom properties on `.stage`.

## Level rounding
`set_level_divisions`: `level_volts = rounded(divisions - position) * volts_per_div`, reusing the existing `rounded` (make it visible to `model.rs`). All level writes go through this function.

## Tests
Unit and domain:
- Given level 0 V, when stepped up three times and down three times, then the level tag is `T1 ↗ 0.00 V` (fails today).
- Given a trigger position marker at 0.5, when nudged right, then its label side flips; nudged back, it flips again.
- Given a disabled marker of each handle type on each side of the middle, when focused, then the tooltip carries the expected direction class.
- `layout-tier.test.ts`: new thresholds.

E2e (`marker-gutters.spec.ts`, Chromium and WebKit). Common assertion: the union of `.shape` and `.tag` boxes, grown by 2 px, lies inside `[data-region="scope"]` and does not intersect the Scope screen; the screen is inside the stage, 10:8 and at least 32 x 25.6 rem. Drive values with the stub (`instrument_changed`).
- Given Yt at 1024x720, 1024x1200 and 1440x1400 (100 %) and 1536x1080 (150 %), when the trigger position is 0, 0.5, 1, then the top handle passes.
- Given the same sizes, when the level tag is `T4 ↘ −12.3 mV` at level -4, 0, +4 div, then the level handle passes.
- Given XY at 1024x720 and 1536x1080 (150 %), when the X ground is at left, centre and right, then the marker passes.
- Given a focused handle and a handle held in drag (pointer down, no release), then both pass.
- Given a height-limited window, then the screen is horizontally centred in the stage; given 1440x1400, then it is shifted left and the right space is 8.5 rem.
- Given offline or roll state, when each handle is focused at both ends, then the reason tooltip lies inside the stage.

Run the full e2e suite: windows near an old threshold (for example 800 px high) change tier, and graph sizes shrink.

If a calculated tier value still scrolls, recalibrate by the rule in layout-calibration.md and report the numbers to `staff-engineer`.

## QA notes
- `pending` (`...`) is not reachable in the app (wiring out of scope): cover by component state only.
- Check label fit in WebKit and with the platform monospace fallback (about 6 px spare).
- Check pointer drag of all handles after the gutter boxes change, and cursor and peak placement near the screen edges.
- FFT view must look as before apart from the 16 px taller top and 8 px taller bottom gutters.
- Compare view switching Yt to XY: the graticule must not move.
- No hardware needed (run with `SWEEPSCOPE_NO_HARDWARE=1` and hidden USB).

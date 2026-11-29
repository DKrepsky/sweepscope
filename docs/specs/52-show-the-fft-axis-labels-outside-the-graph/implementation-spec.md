# Implementation spec: FFT axis labels outside the graph (#52)

Status: approved (G3), addendum included
Links: story #52, [design spec](design-spec.md), [AxisLabels](../../design-system/axis-labels.md). File and task details: [work-plan.md](work-plan.md). No ADR: nothing architectural.

## Scope
The approved design, on screen and in the PNG screenshot. Frontend only: the backend already sends tick positions and texts (ADR 0018), and no message, command, state, hardware access or architecture rule changes. Fixing other label or screenshot behaviour is out of scope.

## Modules and responsibilities
| Module | Responsibility after the change |
|---|---|
| `ui/axis-labels` (new) | Places given texts beside one graph edge; owns the anchoring rule |
| `ui/graph` | Graticule, traces and gutters only; no longer knows about ticks or draws text inside the frame |
| `pages/main-window`, scope stage | In FFT view: wider side padding and labels in the left and bottom gutters |
| `ui/screenshot` | Optionally draws axis labels outside the graph and reserves room for them |
| `pages/main-window`, screenshot composer | Passes the labels when the view is FFT |
| `design-system` | Token `size-gutter-axis` (4 rem) |

`app` and `api` are unchanged. The graph model keeps carrying the ticks (`at` from the left, or from the bottom).

## Interfaces
```ts
// ui/axis-labels, used by the screen component and the PNG
interface AxisLabel { at: number; text: string }                 // at: 0..1 from the left or from the bottom
type LabelAnchor = 'start' | 'center' | 'end';
function bottomAnchor(at: number): LabelAnchor;                  // 0 start, 1 end, else center
// AxisLabels component: { edge: 'left' | 'bottom'; labels: readonly AxisLabel[] }

// ui/screenshot
interface ScreenshotSpec { /* as today */ axisLabels?: { left: AxisLabel[]; bottom: AxisLabel[] } }
// present: gutter layout (picture 992 wide, graph at x = 88, 24 below the graph); absent: today's layout
```
Removed: `Tick`, `GraphFrame.ticksX` and `GraphFrame.ticksY` from `ui/graph`.

## Workflows
- **Screen:** spectrum state, then the existing selector (FFT view only), then the scope stage, which hands the ticks to `AxisLabels` instead of the graph frame. Labels are placed as percentages of the screen box, so resize and text scale need no code.
- **Layout:** the stage already measures its content box, so the wider FFT padding shrinks the graph only when width limits it. Leaving FFT restores padding and removes the labels.
- **PNG:** the composer sets `axisLabels` only in FFT view; the screenshot layout and drawing key on its presence and do not know about views.

## Critical decisions
1. Screen labels are DOM text and PNG labels are canvas text. They share the data type and the anchoring rule, not the drawing; distances and size are the same figures from the design, and tests check both.
2. The in-frame tick drawing is deleted, not kept as an option (the FFT view is its only product user).
3. No change to the `Graph` gutter boxes: the labels may extend past the 40 px left gutter box into the stage padding.

## Work packages
One package, `developer-1`: the changes are small, sequential and share types. Splitting would only add a handover. E2e tests stay with QA.

## Test strategy
| Given | When | Then | Level |
|---|---|---|---|
| Labels at 0, 0.5, 1 on each edge | rendered | each is at its fraction, end labels anchored inward, hidden from assistive technology | unit |
| FFT view, dBV or Linear | stage rendered | level labels in the left gutter, frequency labels in the bottom gutter, texts unchanged | component |
| Yt or XY view | stage rendered | no axis labels; XY X-ground marker still there | component |
| A graph frame | drawn | the graticule contains no text | unit |
| A spec with axis labels | PNG drawn | every label lies outside the graph rect and inside the picture; size as designed | unit |
| A spec without axis labels | PNG laid out | layout identical to today | unit |
| FFT or Yt model | screenshot spec built | labels present only for FFT | unit |
| 1024x720 and larger, text scale 100 to 200 %, pixel ratio 1 to 2 | FFT shown | labels aligned with grid lines within 1 device pixel, none clipped or overlapping; Yt unchanged | e2e (QA) |
| Running app (WebKitGTK), simulator | FFT shown and screenshot saved | visual check of fit and PNG | manual (QA) |

## Risks and hardware limits
- No hardware impact (PRD 5.2 not affected); the simulator is enough.
- The fit figures assume about 6.6 px per mono character, leaving 9 px spare in the left gutter. A wider fallback font in WebKitGTK is caught by the manual check.

## Dependencies
None added.

## Found while planning, not in scope
Now in scope through the addendum.

Confirmed by reading code (not run); each is a candidate bug for the PM.

- Before the first record (or with no channel data) the six frequency labels all read `0.00 Hz`.
- Micro is written `u` instead of `µ` by both formatters, app-wide.
- The FFT PNG ignores the view: trigger markers, cursor lines if set, and the time-base header are drawn.
- The XY PNG has no XY trace, and no PNG has the math trace.

## Addendum: fixes added to #52
Status: approved (G3); dimming added afterwards by the human. Covers the six criteria added to the issue. It widens the scope above to two backend crates; still no new message, command, state, dependency, hardware access or ADR.

### Modules and responsibilities
| Module | Change |
|---|---|
| `pages/main-window`, screenshot composer | Describes the same graph as the screen for the current view |
| `ui/screenshot` | Can also draw the XY scale tags inside the graph; draws the XY and math traces it is given |
| `features/spectrum` | Sends no frequency ticks while it has no record; screen and PNG both follow |
| `libs/engineering-format`, `app/formatting` | Write micro as `µ` (U+00B5) |

### What the PNG contains, by view
| Item | Yt, roll | XY | FFT |
|---|---|---|---|
| Traces | channels, math | XY trace | spectra, math spectrum |
| Dots interpolation | as set | not applied | not applied |
| Trigger markers, cursor lines, `Time` and `Cursors` header lines | as today | none | none |
| Scale tags | none | X and Y, as on screen | none |
| Axis labels outside | none | none | as built (frequency labels only with data) |
| Math header line (decision 1) | when the trace is shown | none | when the trace is shown |

Title, channel lines, `Trigger` line, measurement table, footnotes and `Frozen` label stay in every view.

Traces are dimmed in the PNG only when they are dimmed on screen (disconnected or offline scope), not merely because capturing stopped. The screen and the composer use one shared rule, so they cannot drift again.

### Interface
```ts
interface ScreenshotSpec { /* as above */ tags?: { corner: 'top-left' | 'bottom-right'; text: string; color: string }[] }
```
The graph part already accepts `math` and `xy`; the composer did not pass them. `SpectrumState.ticksX` may now be empty (same type).

### Critical decisions and risks
1. **Visual choice:** the PNG gets a math header line with the text of the on-screen math chip. The criterion asks only for the trace, but without the line its scale is unknown. Recommended.
2. `Cursors` header line and Dots drawing are treated as time-view items, because the screen shows neither in XY or FFT. The `Trigger` line stays: the criteria do not list it and the screen keeps the trigger settings in every view.
3. "No spectrum data" means the backend has no record. Level labels stay; a held record keeps its frequency labels.
4. `µ` is changed at the formatters, so it also reaches backend messages (pulse width, auto-setup, setup load warnings). Input parsing already accepts `u` and `µ`. CSV, setup and recording files do not use these formatters. Risk: a CSS uppercase style would turn `µ` into a capital that looks like `M`; no such place was found, and the work package checks again.

### Test strategy
| Given | When | Then | Level |
|---|---|---|---|
| XY view with a trace | PNG built | trace and both scale tags; no trigger, cursors, `Time` line | unit |
| Math trace shown | PNG built | math trace and header line | unit |
| FFT view, cursors and Dots set | PNG built | none of the time-view items; lines, not dots | unit |
| Yt view | PNG built | as before, plus math when shown | unit |
| Stopped, scope connected | PNG built | traces at full intensity, `Frozen` label kept | unit |
| Held frame, scope disconnected or offline | PNG built | traces dimmed as on screen | unit |
| No record | spectrum state read | no frequency ticks, level ticks present | module |
| Micro value | formatted in Rust and TypeScript | `µ`; both match the shared golden file | unit |
| `500 us`, `500us` and `500 µs` typed | parsed | accepted as today | unit |
| Each view, running app | PNG saved | matches the screen | manual (QA) |

### Seen, not in scope
- Persistence ghosts are not in the PNG.

### Developer follow-ups from WP1
- The token line in `docs/design-prototype/tokens.css` is accepted: that file holds the canonical token values and a parity test requires it. The work plan omitted it.
- The stale comment on `ticksX`/`ticksY` in `app/main-window/types.ts` is fixed in WP2.

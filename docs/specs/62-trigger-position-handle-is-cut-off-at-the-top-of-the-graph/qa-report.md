# QA report: Graph handles are cut off at the edges of the display (#62)

Build or commit: c95c4e5 (`fix/62-trigger-position-handle-is-cut-off-at-the-top-of-the-graph`), compared with `main`
where stated.
Date: 2026-11-30

## Summary
Verdict: pass

All ten acceptance criteria pass. No bug caused by this change was found. Problems seen on `main` as well are listed
below and handed to the product manager. One part of AC4 (waiting for confirmation) cannot be reached in the app and was
checked only by the component test.

| Criterion | Result | Evidence |
|---|---|---|
| AC1 top handle at 1024x720, 100 % | pass | MG, real app (label y 80 to 96, stage starts at 72) |
| AC2 height-limited larger window | pass | MG, real app at 125 % and 150 % |
| AC3 position 0, 50, 100 % | pass | MG, real app (drag to 0 and 100 %) |
| AC4 drag, keyboard focus, waiting | pass; waiting: component test only | MG, QA, real app |
| AC5 outside the graticule, graticule whole | pass | MG, QA |
| AC6 longest level label, width-limited | pass | MG, QA (fonts), real app 1440x1400 |
| AC7 level at limits, dragged, focused | pass | MG, QA, real app |
| AC8 XY X ground at left, centre, right | pass | MG, QA, real app |
| AC9 outside graticule, not below minimum | pass | MG, QA, `tiers.spec` |
| AC10 text 100 % and 150 % | pass | MG, QA (also 125 and 200 %), real app |

MG = `marker-gutters.spec.ts`, QA = `marker-gutters-qa.spec.ts` (new, added by QA).

## Results
| Test ID | Result | Notes |
|---|---|---|
| T01 to T04 | pass | Real app, 1024x720: graph 546 x 437; label flips above 50 % |
| T05 | component test only | `Marker.test.ts` in the unit run; layout not seen in a browser |
| T06 | pass | Real reason texts; real app disconnected and roll |
| T07 | pass | Spare beyond the ring at 100 %: 3.6 to 5.9 px per fallback mono font (both engines); WebKitGTK real app: about 2 px (tag 100 px) |
| T08, T09 | pass | Real app: ring and label whole against the sidebar border |
| T10, T11 | pass | |
| T12 | pass | Includes 1024x720 at 125, 150, 200 % (scroll tier) |
| T13 | pass | |
| T14 | pass | Needs the text selection cleared between drags, see existing problem 1 |
| T15 | pass | Same screen box in Yt and XY (e2e and real app) |
| T16 | pass | Real app FFT looks as on `main`; see observation 1 |
| T17 | pass with note | Peak placed near the right edge; cursor near edges only through the existing cursor e2e |
| T18 | pass | Handle whole and disabled after release |
| T19, T20 | pass | Real app: Tab reaches ground, level, position; Alt+arrow nudges |
| T21, T22 | pass | |
| T23 | pass | Acquisition tests pass; one unrelated test is flaky, see existing problem 5 |
| T24 | pass after rerun | Full e2e (before the QA spec was added): 852 passed, 1 skipped (clipboard, Chromium only), 3 failed under load (graph frame budget on both engines, WebKit badge tooltip timing; #59); those pass alone. Gutter and tier specs afterwards: 346 passed. `npm test` and `npm run check` pass |

## Bugs
No bug of this change.

Existing problems (seen on `main` too unless stated), handed to the product manager:

| # | Problem | Severity (proposed) | Status |
|---|---|---|---|
| 1 | Dragging a handle selects page text (blue highlight over the graph in the real app, stays after release). A following press can then be cancelled: a value is committed while the button is still held and nothing on release | medium | handed off |
| 2 | FFT peak marker value label is cut at the right edge in a width-limited window (1440x1400) | low | handed off |
| 3 | Dock Vertical `POS` value is cut (`0.0(` instead of `0.00`) at 1440x1400, 100 % | medium | handed off |
| 4 | At 1024x720 the content region overflows by about 1 px: a scrollbar thumb appears and the wheel moves the content | low | handed off |
| 5 | Rust test `given_a_stopped_scope_when_autoset_fails_then_capturing_is_switched_off_again` fails now and then (2 of 7 runs). The diff does not touch its path; cause is a hypothesis (timing); not run on `main` | low | handed off |

Observations, no user effect found:
1. In FFT at a width-limited size the empty right gutter box (136 px) is wider than the 64 px stage padding, so the
   stage has 72 px of hidden horizontal overflow (new with this change). A drag past the edge did not scroll it.
2. After a handle loses focus, the real app once or twice left a thin sliver of the focus colour beside its label until
   the next repaint (Xvfb, software rendering; not checked on `main`).

## Not tested and why
- "Waiting for confirmation" (`...`) in a browser: not reachable in the app.
- macOS and Windows fonts and WebViews: not available. The level label has little spare room at 100 %.
- OS display scale 200 % (`GDK_SCALE`), and a packaged build: the real app was a debug build with the dev server.
- Real 6254BC: not needed (layout and rounding only); hardware was blocked in every app run.
- Disabled X ground reason in the real app (XY is not reachable in roll or offline): e2e only.
- The Trigger tab scroll amounts at the h4 tier (design D) were not measured separately.

## Screenshots and logs
Kept in `.claude/tmp/62/qa/` (not committed): `real-*.png` (branch), `main-*.png` (before), `e2e-full.log`,
`e2e-qa-new.log` (first run, shows the cancelled drags), `e2e-qa-new2.log`, `e2e-gutters-final.log`,
`main-drag-probe.txt`.

# QA report: Graph handles are cut off at the edges of the display (#62)

Build or commit: 5aaee2d (fix round 2791500 on top of c95c4e5), branch
`fix/62-trigger-position-handle-is-cut-off-at-the-top-of-the-graph`, compared with `main` where stated. T01 to T24 ran
on c95c4e5; T25 to T28 and the final full run on 5aaee2d.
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
| T25 | pass | 23877 level, range, probe and position combinations: same level text after reload, at most 5e-7 div apart, second round trip identical. Real app: saved 0.0123456789 V reloads as `12.3 mV`. See note 1 |
| T26 | pass | Real app: saved 5.6e-17 V loads as `0.00 V`; autoset ends at `0.00 V` and saves 0.0. The residue autoset plan itself: Rust test only |
| T27 | pass | No sideways overflow at 1024x720, 1024x1200, 1440x1400, 1920x1080, 1536x1580 (150 %), 2880x2800 (200 %); level handle whole back in Yt; real app FFT and Yt at 1440x1400 look right. Without a peak marker label at the right edge (existing problem 2) |
| T28 | pass | 90 placements per engine, c95c4e5 against 2791500: no difference |
| T24 | pass after rerun | Final state 5aaee2d plus the 8 new T27 cases: full e2e 936 passed, 1 skipped (clipboard, Chromium only), 3 failed under load (graph frame budget on both engines, WebKit badge tooltip timing; #59); all pass when run alone. `npm test`, the `npm run check` gate, `cargo deny`, `cargo audit` and `npm audit` pass (one `npm test` run hit existing problem 5; the rerun passed) |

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

| 6 | After a handle loses keyboard focus, a thin blue line (about 2 px, the height of the label) can stay at the outer edge of its value label, as if part of the focus ring was not erased. It is visible to the user and cosmetic only. It does not happen every time; in the one timed case it was gone about 35 s later without input. Seen on `main` too. Only seen in the app under a virtual display with software rendering, so a normal desktop is not confirmed | low | handed off |

Fixed in 2791500 and retested: the hidden FFT overflow of the first round (T27).

Notes, no action needed for this change:
1. The fix commit and the round-trip test comment say a reloaded level differs by about 1e-9 V. The rounding step is
   1e-6 division, so the bound is half of that times V/div and probe (up to 5 uV at 10 V/div, 1x), and the test accepts
   1e-6 V. The shown text did not change in any T25 case.

## Not tested and why
- "Waiting for confirmation" (`...`) in a browser: not reachable in the app.
- macOS and Windows fonts and WebViews: not available. The level label has little spare room at 100 %.
- OS display scale 200 % (`GDK_SCALE`), and a packaged build: the real app was a debug build with the dev server.
- Real 6254BC: not needed (layout and rounding only); hardware was blocked in every app run.
- Disabled X ground reason in the real app (XY is not reachable in roll or offline): e2e only.
- The Trigger tab scroll amounts at the h4 tier (design D) were not measured separately.
- Fix round: loading a setup through the File menu in the real app (the start-up reload uses the saved setup file).

## Screenshots and logs
Kept in `.claude/tmp/62/qa/` (not committed): `real-*.png` (branch), `main-*.png` (before), `e2e-full.log`,
`e2e-qa-new.log` (first run, shows the cancelled drags), `e2e-qa-new2.log`, `e2e-gutters-final.log`,
`main-drag-probe.txt`; fix round: `r2-*.png` (`r2-sliver*.png` for existing problem 6), `e2e-full-final.log`,
`e2e-final-rerun.log`, `npm-test-final.log`, `npm-check-final.log`.

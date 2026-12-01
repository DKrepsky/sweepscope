# Test plan: Graph handles are cut off at the edges of the display (#62)

## Scope and risks
Frontend layout (gutter tokens, Graph gutters, ScopeStage grid and measure box, Marker label and tooltip side, height
tiers) and one backend rounding of the trigger level. Under test: commit c95c4e5, then the fix round 2791500
(T25 to T28; final state 5aaee2d).

Risks: label fit with real platform fonts (little spare at 100 %); pointer drag after the gutter boxes changed; the
wider right gutter in views that do not use it (FFT); backend reason texts longer than the test texts; graticule moving
between views; tier thresholds.

PRD section 5 (hardware limits) is not touched: no device behaviour changes.

Pass condition for "whole" (design acceptance mapping): shape and label, grown by the 2 px ring, lie inside the stage
and outside the screen.

## Test cases
Criteria are numbered in issue order (AC1 to AC10).
`MG` = `frontend/e2e/marker-gutters.spec.ts`, `QA` = `frontend/e2e/marker-gutters-qa.spec.ts`; e2e runs on Chromium
and WebKit with the IPC stub. "Real" = the app in WebKitGTK under Xvfb with the simulator, USB hidden.

| ID | Given / when / then | Kind | Covers criterion | Hardware needed |
|---|---|---|---|---|
| T01 | Yt 1024x720 at 100 %, top handle shown, whole and below the toolbar | e2e MG, real | AC1, AC5 | no |
| T02 | Height-limited larger windows (1536x1080 at 150 %, real 1440x1400 at 125 % and 1536x1580 at 150 %) | e2e MG, real | AC2 | no |
| T03 | Trigger position 0, 50, 100 %: label side and whole | e2e MG, real | AC3 | no |
| T04 | Top handle dragged and keyboard-focused: ghost, ring, label whole; nudge past 50 % switches side | e2e MG and QA, real | AC4 | no |
| T05 | Pending (`...`) state | component test only (not reachable in the app) | AC4 | no |
| T06 | Disabled top handle (roll, no scope), real reason texts, both ends and centre | e2e QA | design states | no |
| T07 | Width-limited window, longest level label whole (100 to 200 %), each fallback monospace font | e2e MG and QA, real | AC6, AC10 | no |
| T08 | Level at top and bottom limit, dragged, focused: handle, label, ring whole | e2e MG and QA, real | AC7 | no |
| T09 | Disabled level handle, real reason texts | e2e QA, real (roll) | design states | no |
| T10 | XY 1024x720, X ground left, centre, right whole | e2e MG, real | AC8 | no |
| T11 | Whole graticule visible, 10:8, not below minimum; handles outside it | e2e MG, tiers.spec | AC5, AC9 | no |
| T12 | Text 100 % and 150 % (also 125 % and 200 %) for all handles | e2e MG and QA, real | AC10 | no |
| T13 | Y ground handle at bottom, centre, top: whole | e2e QA, real | AC9 (neighbour) | no |
| T14 | Pointer drag of all four handles past both ends and to a quarter: whole, command value matches the screen | e2e QA, real | neighbour of AC4, AC7, AC8 | no |
| T15 | Yt to XY to Yt: graticule does not move | e2e QA, real | design B | no |
| T16 | FFT: both gutters at least 4 rem, screen centred, axis labels and look unchanged, no sideways scroll | e2e QA, `fft-axis-labels.spec`, real | neighbour | no |
| T17 | FFT peak placement near the screen edge; cursor near screen edges | real, existing e2e | neighbour | no |
| T18 | Disconnect while a handle is held in a drag | e2e QA | edge case | no |
| T19 | Window resized across tiers with handles at their ends | e2e QA, real | edge case | no |
| T20 | Keyboard: Tab reaches each handle, ring whole, Alt+arrow nudges | real, e2e QA, `marker-a11y.spec` | AC4, AC7 | no |
| T21 | Screen centred when height-limited; shifted left with 8.5 rem right when width-limited | e2e MG | design B | no |
| T22 | Height tier thresholds | `tiers.spec`, unit | design D | no |
| T23 | Level text after steps up and down returns to `0.00 V`; real label lengths | Rust domain tests | impl decision 2 | no |
| T24 | Full e2e suite, unit tests | auto | regression | no |
| T25 | Saved setup reloads its level (rounded to 1e-6 div): same text, stable on a second round trip, across ranges, probes, positions | Rust tests, temporary probe, real app | fix round | no |
| T26 | Float-residue level from a setup file or an autoset plan shows `0.00 V`; autoset in the app | Rust tests, real app | fix round | no |
| T27 | FFT stage has no hidden horizontal overflow; back in Yt the level handle is whole | e2e MG and QA | fix round | no |
| T28 | Disabled-reason placement identical before and after (every handle, ends and middle, both engines) | temporary e2e probe on c95c4e5 and 2791500 | fix round | no |

## Environment
Linux, simulated backend only (no 6254BC used, `SWEEPSCOPE_NO_HARDWARE=1`, USB hidden). Playwright Chromium and
WebKit on private ports 5473/4473. Real app: debug build of the branch, WebKitGTK on Xvfb `:87`, dev server 5573.

## Entry and exit criteria
Entry: developer handoff, branch builds. Exit: every case run or listed as not tested; no open bug of this change at
medium severity or higher.

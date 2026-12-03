# QA report: Tooltips run off the bottom of the window and come in two styles (#66)

Build or commit: `65eba27` on `fix/66-tooltips-run-off-the-bottom-of-the-window-and-come-in-two-styles` (local only), compared with `main`
Date: 2026-12-03

## Summary
Verdict: fail

All seven acceptance criteria passed in the cases run. Two things block release:

1. BUG-44 (code review finding 1, reproduced here): a tooltip appears by itself after its hint is removed and returns. Fix and retest T23.
2. BUG-45: layout moves more than the accepted 1-2 px. Product Manager accepts it, or the developer fixes it.

## Results
| Test ID | Result | Notes |
|---|---|---|
| T01 | pass | e2e Chromium and WebKit; real window at 1024x720 and 1920x1080 (status items and calibration tag open above) |
| T02 | pass | e2e and real window; gray, below when there is room |
| T03 | pass | Math row toggle tooltip is below the control at 1024x720 because it fits (690 to 719 of 720), as the placement rule says; the work plan expected "above" |
| T04 | pass | e2e at both sizes in both engines. Real window: the states listed under T07 only |
| T05 | pass | 48 distinct texts on `main` and on the branch (1024x720). Intended differences: with the group disabled, Interp options show only the reason; the `Mixed` badge no longer also shows the chip's system title. Double spaces in the Math chip text became single |
| T06 | pass | no `title` hint in any state (`main`: 124 sightings) |
| T07 | pass | real WebKitGTK app, simulator: gray tooltips only, still no system tooltip after about 3.5 s. Interp, channel toggles, probe, BW, Inv, Autoset, Single, math chips, status items, calibration tag, and at 1920x1080 also roll-mode handles, XY, drawer buttons, calibration dialog |
| T08 | pass | e2e |
| T09 | pass | e2e Tab-through; real window: Interp shows at once on focus, `Esc` closes. See observation 3 |
| T10 | pass | e2e |
| T11 | pass | e2e; real window: nothing over the calibration dialog |
| T12 | pass | e2e and real window: `Esc` closes the dialog, then the tag tooltip of the returned focus |
| T13 | pass | disabled marker: e2e and real window; disabled cursors: e2e only |
| T14 | pass | e2e drag and keyboard. One WebKit failure came from the test itself (page text left selected by the previous drag); after clearing it, 3 of 3 passed, on `main` too |
| T15 | pass | e2e (three states); real window (not calibrated). See observation 1 |
| T16 | pass | e2e both views; real window XY only |
| T17 | pass | search clean: no `title` hint or `role="tooltip"` outside `ui/tooltip`, no remains of the old implementations. Lint runs in `npm run check`; I did not plant a violation to see it fail |
| T18 | fail | Chromium rectangles at 1024x720, 1440x900, 1920x1080: trigger Source row moves 1 px in the stubbed normal state and up to 3-4 px with the trigger group disabled; XY horizontal axis selector is 2 px narrower (BUG-45). Otherwise only the disabled option border moved from wrapper to button |
| T19 | fail | real window, default state (CH2-4 off): source selector 3 px narrower and slope toggle 3 px further left at both sizes (BUG-45). Vertical tab at 1024x720: AC/DC, BW, probe and Inv sit 1 px left of `main`, field `POS` 1 px narrower (not seen in Chromium rectangles; cause not determined). All other pixel differences are single colour levels (none left at 6 % fuzz in the regions checked) |
| T20 | pass | e2e (resize and disconnect while open) |
| T21 | pass | e2e below minimum size |
| T22 | pass | `npm run check` and `npm test` exit 0; full e2e Chromium and WebKit with `tooltip-qa.spec.ts`: 963 passed, 3 skipped, 0 failed (3 workers). The T23 cases were added afterwards |
| T23 | fail | shown and pending variants, expected-failing (`test.fail`, BUG-44). With `test.fail` switched off, Chromium shows 1 tooltip where 0 is expected; WebKit run only with it on (fails as expected) |

## Bugs
| Bug | Severity | Status |
|---|---|---|
| BUG-44: tooltip comes back by itself after its hint was removed while shown or pending | medium | open, fix announced for this round; sent to developer-1 |
| BUG-45: trigger Source row moves 3-4 px (accepted: 1-2 px), XY axis selector 2 px | minor | open, needs fix or Product Manager acceptance; sent to developer-1 |

BUG-44 steps: put the graph in a state where the trigger level marker is disabled with a reason; hover it (for 700 ms, or leave before 500 ms); while still over it, let the state enable the marker; move the pointer away; let the state disable it again. Expected: no tooltip until a new hover or focus. Actual: the tooltip is visible. Hypothesis from reading the code: without a hint the host loses `data-tooltip`, so leave and blur are ignored and the open or pending state is never cleared. At retest remove the `test.fail` line in `frontend/e2e/tooltip-qa.spec.ts`.

BUG-45 hypothesis: each disabled segmented option lost the 1 px wrapper border, so the shift grows with the number of disabled options (three channels off gives 3 px). The new widths equal the enabled-state widths.

## Observations (not counted as bugs)
1. Calibration tag tooltip: `main` was always 336 px wide, the branch shrinks to its text (121 px with no channels, 242 px calibrated, 21rem maximum). This matches `docs/design-system/tooltip.md` but is a visible change.
2. At 1024x720 the Interp row on the Horizontal tab is partly below the fold of the scrollable dock. Same on `main`.
3. A hint that appears while its control already has focus shows only after focus returns (developer's known gap, not exercised by QA). From code, `main`'s marker showed its reason at once.
4. From code, not separately asserted: a mouse click on a control that used to have a `title` now opens its tooltip at once through focus, as buttons already did on `main`.

## Not tested and why
- Real 6254BC: not needed (frontend only). No hardware was opened; app runs had USB hidden.
- Real window only, covered by e2e instead: disabled cursors, disconnected state, trigger accuracy note, FFT view, `Mixed`, alias and clip hints.
- Installed package (`.deb`, AppImage) and a real desktop session or window manager: debug build under Xvfb only.
- OS display scaling above 1 and touch input.
- `cargo deny`, `cargo audit`, `npm audit`: no dependency change.

## Screenshots and logs
Kept in `.claude/tmp/66/qa/` (not committed): `check.log`, `test.log`, `e2e-full.log`, `compare/`, `compare-diff.txt`, `real/` (`PM-*` is `main`, `PB-*` the branch).

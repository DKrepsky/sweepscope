# QA report: Tooltips run off the bottom of the window and come in two styles (#66)

Build or commit: `12c9fb1` on `fix/66-tooltips-run-off-the-bottom-of-the-window-and-come-in-two-styles` (local only), compared with `main` (`0c4d6dc`). Second round; the first round tested `65eba27`
Date: 2026-12-03

## Summary
Verdict: fail

Blocks release:

1. BUG-46 (code review blocker, reproduced in Chromium and WebKit): a hint that appears under a focused control cannot be closed with `Esc`, and no other tooltip can show while the focus stays. Introduced by the fix round.
2. The final full e2e run was skipped because another fix follows. It is needed on the final head.

Not blocking in my view, Product Manager decides: the 1 px left of BUG-45.

BUG-44 is fixed. The trigger row and XY axis selector parts of BUG-45 are fixed.

## Results
At `12c9fb1`: T06, T09, T10, T15, T17 to T19, T22 to T24, and every case covered by `tooltip.spec.ts` or `tooltip-qa.spec.ts` (see T22). Manual and real-window results of the other cases are from `65eba27`.

| Test ID | Result | Notes |
|---|---|---|
| T01 | pass | e2e Chromium and WebKit; real window at 1024x720 and 1920x1080 (status items and calibration tag open above) |
| T02 | pass | e2e and real window; gray, below when there is room |
| T03 | pass | Math row toggle tooltip is below the control at 1024x720 because it fits (690 to 719 of 720), as the placement rule says; the work plan expected "above" |
| T04 | pass | e2e at both sizes in both engines. Real window: the states listed under T07 only |
| T05 | pass | 48 distinct texts on `main` and on the branch (1024x720). Intended differences: with the group disabled, Interp options show only the reason; the `Mixed` badge no longer also shows the chip's system title. Double spaces in the Math chip text became single |
| T06 | pass | no `title` hint in any state (`main`: 124 sightings). Repeated at `12c9fb1` across the dock tabs (`tooltip.spec.ts`) |
| T07 | pass | real WebKitGTK app, simulator: gray tooltips only, still no system tooltip after about 3.5 s. Interp, channel toggles, probe, BW, Inv, Autoset, Single, math chips, status items, calibration tag, and at 1920x1080 also roll-mode handles, XY, drawer buttons, calibration dialog |
| T08 | pass | e2e |
| T09 | fail | Tab-through and real window passed; a hint that appears under focus cannot be closed with `Esc` (BUG-46) |
| T10 | fail | passes for focus and hover; fails once a hint appeared under focus: no other tooltip can show (BUG-46) |
| T11 | pass | e2e; real window: nothing over the calibration dialog |
| T12 | pass | e2e and real window: `Esc` closes the dialog, then the tag tooltip of the returned focus |
| T13 | pass | disabled marker: e2e and real window; disabled cursors: e2e only |
| T14 | pass | e2e drag and keyboard. One WebKit failure came from the test itself (page text left selected by the previous drag); after clearing it, 3 of 3 passed, on `main` too |
| T15 | pass | e2e (three states); real window (not calibrated). Tip is 336 px wide on `main` and the branch, both engines and real window. See observation 1 |
| T16 | pass | e2e both views; real window XY only |
| T17 | pass | at `12c9fb1`: new lint fixtures (`svelte:element` title, SVG title, conditional role) pass in `npm test`; `npm run check` exit 0 |
| T18 | fail | rectangles in Chromium and Playwright WebKit, 100 states each, 1024x720 and 1920x1080. Chromium: no group moved; only the 1 px divider now belongs to the disabled button instead of its removed wrapper. WebKit: the same, plus the Vertical rows (BUG-45) |
| T19 | fail | real window. Identical to `main`: Horizontal and Trigger tabs and XY Horizontal tab at 1024x720 (2 px of icon noise), Horizontal and Trigger groups at 1920x1080 (Yt and XY), including source, slope and X/Y axis selectors. Different: Vertical rows (field `POS` 1 px narrower; AC/DC, BW, probe, Inv and math selectors 1 px left) at 1024x720 and 1920x1080 (BUG-45) |
| T20 | pass | e2e (resize and disconnect while open) |
| T21 | pass | e2e below minimum size |
| T22 | pass | partial: `npm run check` and `npm test` (1473 frontend tests) exit 0; `tooltip`, `tooltip-qa`, `tiers`, `gallery`, `single-text-size` and `csp` specs in Chromium and WebKit: 340 passed, 2 skipped, 0 failed (3 workers, BUG-46 cases expected-failing). Full e2e not run |
| T23 | pass | shown and pending variants, Chromium and WebKit; `test.fail` removed. Not exercised in the real window |
| T24 | fail | `Esc` and hover-another cases expected-failing (`test.fail`, BUG-46) in both engines; focus-leaves case passes |

## Bugs
| Bug | Severity | Status |
|---|---|---|
| BUG-44: tooltip comes back after its hint was removed while shown or pending | medium | fixed, verified (T23) |
| BUG-45: trigger Source row moved 3-4 px, XY axis selector 2 px | minor | fixed, verified in both engines and the real window |
| BUG-45 remainder: Vertical rows 1 px off in WebKit | trivial | open |
| BUG-46: a hint that appeared under focus reopens as soon as it is closed | major | open, release blocker; another fix announced |

BUG-46 steps: focus a control that has no hint (trigger level marker, by keyboard); let the state disable it so that its reason appears under the focus; press `Esc`, or hover the calibration tag. Expected: the tooltip closes and stays closed; the hovered hint shows. Actual: the same tooltip is back at once and the hovered one does not stay. Moving the focus away does close it. Hypothesis from reading the code: the new focus effect in `Tooltip.svelte` calls `show()`, which reads `visible`, so every `hide()` runs the effect again.

BUG-45 remainder: reproducible in Playwright WebKit (`span.field` of the Vertical row 220.5 px, on `main` 221.5 px), not in Chromium. Present at 1024x720 since `65eba27`. At 1920x1080 the real window was identical to `main` there at `65eba27` and is not at `12c9fb1`. Cause not determined: switching off the new `.divided.disabled` width rule in Playwright WebKit does not change the field width.

## Observations (not counted as bugs)
1. Calibration tag tooltip: width is `main`'s again (336 px). In the real window it is 3 px taller than on `main` (86 px against 83 px), with the same bottom edge.
2. At 1024x720 the Interp row on the Horizontal tab is partly below the fold of the scrollable dock. Same on `main`.
3. From code, not separately asserted: a mouse click on a control that used to have a `title` now opens its tooltip at once through focus, as buttons already did on `main`.

## Test code
Review finding on sleeps: `tooltip-qa.spec.ts` no longer uses `waitForTimeout`. It installs Playwright's clock and runs it past the 500 ms hover delay (checked with a temporary control case: nothing at 400 ms, shown at 550 ms).

## Not tested and why
- Final full e2e on `12c9fb1`: skipped on the coordinator's instruction, another fix follows.
- Real 6254BC: not needed (frontend only). No hardware was opened; app runs had USB hidden.
- Real window: BUG-44 and BUG-46 (they need a state change under pointer or focus); the full tooltip sweep was not repeated after the fix round; disabled cursors, disconnected state, trigger accuracy note, FFT view, `Mixed`, alias and clip hints (e2e only).
- Installed package (`.deb`, AppImage), a real desktop session or window manager, OS display scaling above 1, touch input.
- `cargo audit`, `npm audit`: no dependency change (the developer reports `cargo deny` ok).

## Screenshots and logs
Kept in `.claude/tmp/66/qa/` (not committed): `check-12c9fb1.log`, `test-12c9fb1.log`, `e2e-affected-12c9fb1.log`, `e2e-full.log` (first round), `compare2/` (rectangles), `real/` (`R2M`/`R3M` are `main`, `R2B`/`R3B` the branch; `r2-1920.png`, `r3-1920.png`, `r3-1024.png`, `r2-cal.png`).

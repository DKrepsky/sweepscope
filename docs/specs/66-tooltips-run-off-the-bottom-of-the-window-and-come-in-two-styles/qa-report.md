# QA report: Tooltips run off the bottom of the window and come in two styles (#66)

Build or commit: `237bc07` on `fix/66-tooltips-run-off-the-bottom-of-the-window-and-come-in-two-styles` (local only), compared with `main` (`0c4d6dc`). Fourth round, a short retest of the number field change; earlier rounds tested `65eba27`, `12c9fb1` and `98fba1f`
Date: 2026-12-03

## Summary
Verdict: pass

The seven acceptance criteria pass. BUG-44, BUG-45 and BUG-46 are fixed. No open bug from this change.

## Results
At `237bc07`: T19 (number fields), T22, T25 and every automated e2e case. T24 manual part and T09, T10, T17, T23: `98fba1f`. T18: `12c9fb1`. Other manual and real-window results: `65eba27`.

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
| T09 | pass | e2e Tab-through; `Esc` closes a tooltip that appeared under focus (e2e and real window, T24). See observation 3 |
| T10 | pass | e2e, including after a hint appeared under focus; nested outer hint under a focused inner control: unit test only (`npm test`) |
| T11 | pass | e2e; real window: nothing over the calibration dialog |
| T12 | pass | e2e and real window: `Esc` closes the dialog, then the tag tooltip of the returned focus |
| T13 | pass | disabled marker: e2e and real window; disabled cursors: e2e only |
| T14 | pass | e2e drag and keyboard. One WebKit failure came from the test itself (page text left selected by the previous drag); after clearing it, 3 of 3 passed, on `main` too |
| T15 | pass | e2e (three states); real window (not calibrated). Tip is 336 px wide on `main` and the branch, both engines and real window. See observation 1 |
| T16 | pass | e2e both views; real window XY only |
| T17 | pass | lint fixtures for `{title}` shorthand on `svelte:element`, SVG title and conditional role in `npm test`; `npm run check` exit 0 |
| T18 | pass | rectangles at `12c9fb1` in Chromium and Playwright WebKit (100 states each): the only differences besides the WebKit Vertical rows were the disabled option divider moving from its removed wrapper onto the button. The Vertical rows were rechecked at `98fba1f` in the real window (T19), not by rectangles |
| T19 | pass | real window, number fields and the controls after them. 1920x1080: identical to `main` at start, with math switched on, and with a channel switched on and off. 1024x720: Vertical tab identical at start and math tab identical with math off. With math available (CH1 and CH2 on) the math `POS` field differs from `main` by 1 px, see observation 4. Tabs other than Vertical: `98fba1f` |
| T20 | pass | e2e (resize and disconnect while open) |
| T21 | pass | e2e below minimum size |
| T22 | pass | `npm run check` and `npm test` (1478 frontend tests) exit 0. Full e2e, standard config, Chromium and WebKit, 3 workers: 980 passed, 3 skipped, 1 failed (`graph.spec.ts` 33 ms frame budget in Chromium, 105 ms); passes alone with 1 worker in both engines. Hypothesis: machine load (average 4 to 8 on 6 cores around the run); the test does not involve tooltips |
| T23 | pass | shown and pending variants, Chromium and WebKit |
| T24 | pass | e2e both engines: `Esc`, hover another, focus leaves, and `Esc` then hint removed and returned (shows once, `Esc` closes). Real window at 1920x1080: trigger `Edge` focused, Time/div wheeled into roll mode: reason shows; `Esc` closes it; calibration tag hover shows only its own tip; wheel back and in again shows it once; `Esc` closes |
| T25 | pass | real window at 1920x1080: pulse width field focused, Time/div wheeled into roll mode: the field keeps focus and shows the reason; `Esc` closes it; back out of roll it is still focused and takes typing and `Enter` without a click. e2e and unit tests cover the rest |

## Bugs
| Bug | Severity | Status |
|---|---|---|
| BUG-44: tooltip comes back after its hint was removed while shown or pending | medium | fixed, verified (T23) |
| BUG-45: layout shift (trigger Source row, XY axis selector, Vertical rows in WebKit) | minor | fixed, verified (T19, again after the number field change) |
| BUG-46: a hint that appeared under focus reopened as soon as it was closed | major | fixed, verified (T24) |

## Observations (not counted as bugs)
1. Calibration tag tooltip: 336 px wide as on `main`; in the real window 3 px taller (86 px against 83 px, measured at `12c9fb1`).
2. At 1024x720 the Interp row on the Horizontal tab is partly below the fold of the scrollable dock. Same on `main`.
3. From code, not separately asserted: a mouse click on a control that used to have a `title` now opens its tooltip at once through focus, as buttons already did on `main`.
4. Math `POS` field after math becomes available, real window: right edge 1 px right of `main` at both sizes (at 1024x720 the selectors after it also move 1 px). On the branch it lines up with the enabled channel fields; on `main` it is 1 px narrower than they are. I count the branch as correct.
5. Not from this change: the channel toggle hint says `Shift+N toggles`, but `Shift+1` and `Shift+2` did nothing in the real window; `main` has the same hint and key handling. Handed to the Product Manager.

## Test code
`tooltip-qa.spec.ts` uses Playwright's clock instead of `waitForTimeout`. All QA test code up to `237bc07` is committed.

## Not tested and why
- Real 6254BC: not needed (frontend only). No hardware was opened; app runs had USB hidden.
- Real window: BUG-44 (needs the hint to change under a resting pointer, e2e only). The full tooltip sweep was not repeated after the fix rounds; disabled cursors, disconnected state, trigger accuracy note, FFT view, `Mixed`, alias and clip hints are e2e only.
- Installed package (`.deb`, AppImage), a real desktop session or window manager, OS display scaling above 1, touch input.
- `cargo audit`, `npm audit`: no dependency change (the developer reports `cargo deny` ok).

## Screenshots and logs
Kept in `.claude/tmp/66/qa/` (not committed): `check-237bc07.log`, `test-237bc07.log`, `e2e-full-237bc07.log`, `compare2/` (rectangles), `real/` (`R7M`/`R7B`, `R9M`/`R9B`, `R10M`/`R10B`: number fields, `main` and branch; `r15.png`: focused pulse width field; `r6-b46.png`: BUG-46 sequence).

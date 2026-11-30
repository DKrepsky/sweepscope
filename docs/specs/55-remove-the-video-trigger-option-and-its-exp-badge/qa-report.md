# QA report: Remove the Video trigger option and its Exp badge (#55)

Build or commit: 93c9766 for the real app; 33824a6 (93c9766 plus QA's e2e cases, test files only) for the automated runs
Date: 2026-11-29

## Summary

Verdict: pass with known issues. No bug is caused by this change. One of the criteria added at G4 has a pre-existing gap: after a fresh start, while interpolation is automatic, the sin(x)/x tooltip lacks its explanation until the mode changes for the first time (T16). The final full e2e run was not green: 3 known timing failures (#59), 770 passed, 1 skipped; all three passed when repeated alone.

## Additions at G4 (commits 95413e2, 93c9766)

| Test ID | Result | Notes |
|---|---|---|
| T14 (AC7) | pass | Real window: stopped, running, roll and disconnected show no badge next to Interp and no readline. Disconnected also e2e |
| T15 (AC8) | pass | Real window: `sin(x)/x SW`, `Linear SW`, `Dots` on the screen. The Dots badge carries no `SW`, as before (unchanged code) |
| T16 (AC8) | pass after a mode change; fails at start (pre-existing) | Real window at 50 ns/div (automatic sin(x)/x): tooltip ends with the "Automatic: ..." sentence. Fresh start at 200 µs/div (automatic Linear): sentence missing. The e2e case passes because the stub delivers the display state by event |
| T17 (AC9) | pass | Real window: Fs, record, capture rate, dead time while running; "Alias CH1" on Fs at 200 ms/div. At 1024x720 only Fs is shown in the status bar (existing priority rule, code unchanged) |
| T18 (AC10) | pass | Real window: FFT readline and Window `SW` badge, XY readline |
| T19 (AC11) | pass | PNG saved through the native dialog from the running Yt view and opened: second line is `Time  200 µs/div  Fs 1.25 MS/s`, status bar showed Fs 1.25 MS/s; no Ts, no "frame mode" |
| T20 (AC11) | pass (e2e and unit only) | Header and status bar both show `-` |
| T21 | pass | Real FFT PNG has no time line; XY covered by e2e |
| T22 | pass | `docs/design.md` J5 and slot table match; `main-window.png` shows no Interp badge and no readline |
| T23 (#56) | #56 still reproduces in FFT and XY, not in Yt | Real WebKitGTK window at 1024x720, 100 % text, Horizontal tab: Yt fits without scrolling; in FFT and XY the readline is cut off at the bottom. #56 was not edited or closed |

QA added e2e cases: header time line from a toolbar screenshot with a known and an unknown rate (`fft-axis-labels.spec.ts`); screen badge per interpolation with the automatic tooltip, and the disconnected Horizontal group (`main-window.spec.ts`).

### Final runs

| Run | Result | Load average (6 cores) |
|---|---|---|
| `npm run check` | pass | 5.6 to 7.4 |
| `npm test` | pass (1440 frontend tests, cargo workspace, 48 tool tests) | 5.6 to 7.4 |
| Full e2e, started by itself by QA (the code reviewer was working in parallel) | 770 passed, 1 skipped, 3 failed | 7.4 at start, 13.3 at end |
| The 3 failures, `--workers=1 --repeat-each=5`, both browsers (20 runs) | 20 passed | 11.4 at start, 8.1 at end |

Failures: `graph.spec.ts` 33 ms frame budget (Chromium and WebKit) and `gallery.spec.ts` Badge tooltip delay (WebKit), all listed in #59.

### Bugs

| Bug | Severity | Status |
|---|---|---|
| None caused by #55 | | |
| sin(x)/x tooltip lacks the automatic explanation until the mode first changes. Hypothesis: the initial display state has revision 0, which `createSlice` drops | low | pre-existing (code unchanged from `main`), handed to product-manager |
| Horizontal tab scroll at 1024x720 in FFT and XY (#56) | low | open, tracked in #56 |

### Not tested and why

- Real 6254BC: not needed. One is on the USB bus; every app run hid USB and set `SWEEPSCOPE_NO_HARDWARE=1`, so it was not opened.
- Saved PNG with an unknown sample rate in the real window: offline without data the screenshot is disabled, and no way was found to unplug a running simulator from the UI.
- Saved PNG after a disconnect with a frozen frame, in the real window: same reason.
- Roll: the screenshot button is disabled, so there is no header to check.
- XY with two channels enabled (a figure on screen) was not opened in the real window; the readline was checked with one channel.
- `cargo deny`, `cargo audit`, `npm audit`: left to the code reviewer's CI parity gate.

Evidence: `.claude/tmp/55/qa2/` (not committed).

## Earlier pass (031c339): the first six criteria

Not rerun by hand, since the new commits do not touch the Trigger group or the gallery; their automated cases ran again in the final runs above. The figures below are those of that pass.

### Results

| Test ID | Result | Notes |
|---|---|---|
| T1, T2 (AC1) | pass | Chromium and WebKit; unit tests cover blocked states |
| T3 (AC1) | pass | Real window, ready and disconnected: Edge and Pulse only; offline tooltip reads "No scope connected" |
| T4 (AC2) | pass | Real window 1024x720: Type row on one line, no empty slot, edge and pulse |
| T5 (AC2) | pass | 150 and 200 % in e2e; 200 % also in the real window |
| T6 (AC3) | pass | Simulator, mouse both directions: selection, slope or polarity icons and Width row follow |
| T7 (AC3) | pass | Real window: Enter selects Pulse, Space selects Edge, Tab goes Edge to Pulse |
| T8 (AC4) | pass | e2e only; the gallery was not opened in the real window |
| T9 | pass | Tooltip "Channel 2 is off" also seen in the real window |
| T10 (AC5) | pass | Only absence assertions match (`gallery.spec.ts`, `TriggerGroup.test.ts`) |
| T11 (AC6) | pass | Only "not planned", "not offered", "not supported", the PRD limit statement and the competitor table remain; `main-window.png` shows Edge and Pulse |
| T12 | 3 failures | See below |
| T13 | pass | `npm run check`; `npm test` (1437 frontend tests, cargo workspace, 48 tool tests) |

#### Timing failures

The machine was heavily loaded by other programs throughout (load average 9 to 17 on 6 cores), so no run on an idle machine was possible. "Alone" below means the only test run started by QA, with one worker, five repeats.

| Test | Full run | Alone | Finding |
|---|---|---|---|
| `graph.spec.ts` 33 ms frame budget | failed, both browsers (45.6 and 47 ms) | 1 of 10 failed (34.1 ms) | Load-sensitive. Graph code is unchanged by #55. Skipped as an assertion in CI |
| `gallery.spec.ts` StatusChip colours, WebKit | failed (30 s timeout) | 0 of 10 failed | Load flakiness |
| `gallery.spec.ts` Badge tooltip delay, WebKit | passed (failed in the developer's run) | 3 of 5 WebKit repeats failed | Test flaw: a probe measured the in-page delay at 503 to 508 ms (correct), while WebKit `hover()` returned after 532 to 653 ms, so the "no tooltip yet" check ran at 832 to 930 ms. Not caused by #55 |

The developer's three failures are therefore consistent with load: two are the graph budget, one is the tooltip test above.

### Bugs

| Bug | Severity | Status |
|---|---|---|
| None caused by #55 | | |
| Disabled trigger sources (channel off or no scope) keep full channel colour, so they look enabled; same code on `main` | low | handed to product-manager |
| Real window 1024x720, 100 % text: the Trigger tab also scrolls, cutting off the Sweep row until scrolled (not covered by #56). Hypothesis: pre-existing, since the removed badge did not set the row height; `main` was not run | low | handed to product-manager |
| Tooltip delay e2e test is unreliable in WebKit under load; graph budget and StatusChip tests are load-sensitive | low | handed to product-manager |

### Not tested and why

- Real 6254BC: not needed (no hardware behaviour change). One is on the USB bus; app runs hid USB and set `SWEEPSCOPE_NO_HARDWARE=1`.
- AC3 with a connected scope: simulator only.
- Offline viewing of a saved capture in the real window: only the disconnected state was run.
- The backend's stored trigger kind was not read directly; the applied state was judged from the UI that renders it. The script-injection bridge was refused by the permission system, so the window was driven by mouse and keyboard.
- `cargo deny`, `cargo audit`, `npm audit`: left to the code reviewer's CI parity gate.
- Design-prototype HTML pages were searched, not rendered.

### Screenshots and logs

Kept in `.claude/tmp/55/qa/` (not committed).

### Addendum (2026-11-29)

- The disconnected e2e case (m3-analyse) sent only `connection_changed`, so the Trigger group was not disabled; it passed without checking that. Until the fix in the following commit it did not disable the group. The case now also emits an instrument state with the trigger control off and waits for `aria-disabled="true"` before asserting. QA's results above are unchanged.
- Reviewer's full e2e on 1f2de5a: 758 passed, 1 skipped, 1 flaky failure (WebKit `gallery.spec.ts` tooltip delay, the known load-sensitive case in the Results section).

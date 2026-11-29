# QA report: Remove the Video trigger option and its Exp badge (#55)

Build or commit: 031c339, plus QA's added e2e cases in `frontend/e2e/m3-analyse.spec.ts` (uncommitted)
Date: 2026-11-29

## Summary

Verdict: pass with known issues. All six acceptance criteria pass and no bug is caused by this change. The final full e2e run was not green: 3 timing failures (756 passed, 1 skipped). The known issues are pre-existing and listed below.

## Results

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

### Timing failures

The machine was heavily loaded by other programs throughout (load average 9 to 17 on 6 cores), so no run on an idle machine was possible. "Alone" below means the only test run started by QA, with one worker, five repeats.

| Test | Full run | Alone | Finding |
|---|---|---|---|
| `graph.spec.ts` 33 ms frame budget | failed, both browsers (45.6 and 47 ms) | 1 of 10 failed (34.1 ms) | Load-sensitive. Graph code is unchanged by #55. Skipped as an assertion in CI |
| `gallery.spec.ts` StatusChip colours, WebKit | failed (30 s timeout) | 0 of 10 failed | Load flakiness |
| `gallery.spec.ts` Badge tooltip delay, WebKit | passed (failed in the developer's run) | 3 of 5 WebKit repeats failed | Test flaw: a probe measured the in-page delay at 503 to 508 ms (correct), while WebKit `hover()` returned after 532 to 653 ms, so the "no tooltip yet" check ran at 832 to 930 ms. Not caused by #55 |

The developer's three failures are therefore consistent with load: two are the graph budget, one is the tooltip test above.

## Bugs

| Bug | Severity | Status |
|---|---|---|
| None caused by #55 | | |
| Disabled trigger sources (channel off or no scope) keep full channel colour, so they look enabled; same code on `main` | low | handed to product-manager |
| Real window 1024x720, 100 % text: the Trigger tab also scrolls, cutting off the Sweep row until scrolled (not covered by #56). Hypothesis: pre-existing, since the removed badge did not set the row height; `main` was not run | low | handed to product-manager |
| Tooltip delay e2e test is unreliable in WebKit under load; graph budget and StatusChip tests are load-sensitive | low | handed to product-manager |

## Not tested and why

- Real 6254BC: not needed (no hardware behaviour change). One is on the USB bus; app runs hid USB and set `SWEEPSCOPE_NO_HARDWARE=1`.
- AC3 with a connected scope: simulator only.
- Offline viewing of a saved capture in the real window: only the disconnected state was run.
- The backend's stored trigger kind was not read directly; the applied state was judged from the UI that renders it. The script-injection bridge was refused by the permission system, so the window was driven by mouse and keyboard.
- `cargo deny`, `cargo audit`, `npm audit`: left to the code reviewer's CI parity gate.
- Design-prototype HTML pages were searched, not rendered.

## Screenshots and logs

Kept in `.claude/tmp/55/qa/` (not committed).

## Addendum (2026-11-29)

- The disconnected e2e case (m3-analyse) sent only `connection_changed`, so the Trigger group was not disabled; it passed without checking that. Until the fix in the following commit it did not disable the group. The case now also emits an instrument state with the trigger control off and waits for `aria-disabled="true"` before asserting. QA's results above are unchanged.
- Reviewer's full e2e on 1f2de5a: 758 passed, 1 skipped, 1 flaky failure (WebKit `gallery.spec.ts` tooltip delay, the known load-sensitive case in the Results section).

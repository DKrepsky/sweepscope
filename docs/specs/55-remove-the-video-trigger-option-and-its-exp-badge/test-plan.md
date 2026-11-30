# Test plan: Remove the Video trigger option and its Exp badge (#55)

## Scope and risks

Frontend and docs removal. Risks: leftover references, a changed Edge/Pulse switch, layout of the Type row, lost disabled-option coverage, e2e timing noise. No hardware behaviour changes (PRD 5.2: video trigger not offered).

Added at G4 (commits 95413e2 and 93c9766): the `SW` badge next to `Interp` and the Yt readline are removed, and the PNG header time line keeps `Fs`. Risks: the software marking of interpolation lost, XY or FFT readlines or the status bar changed by accident, a wrong or missing Fs in the saved picture.

## Test cases

E2E files are in `frontend/e2e/`. AC1 to AC11 follow the order of the criteria in the issue.

| ID | Given / when / then | Kind (e2e auto, manual, UI check) | Covers criterion | Hardware needed |
|---|---|---|---|---|
| T1 | Main window, edge and pulse state: type group is Edge and Pulse, no badge | e2e auto (`m3-analyse`), unit | AC1 | no |
| T2 | Disconnected scope, edge and pulse state: same, no video or experimental in the markup | e2e auto (`m3-analyse`) | AC1 | no |
| T3 | Real window, ready and disconnected: Type row and tooltip show nothing of Video | UI check | AC1 | no |
| T4 | 1024x720, Trigger tab, edge and pulse: Type row one control high, two children | e2e auto, UI check | AC2 | no |
| T5 | 1024x720 at 150 and 200 % text: selector on one line inside its row | e2e auto; UI check at 200 % | AC2 | no |
| T6 | Mouse Edge to Pulse and back in the real window with the simulator: type applied (selection, Width row) | manual | AC3 | no |
| T7 | Keyboard: Enter and Space on Edge and Pulse, Tab order Edge, Pulse, source | e2e auto, manual | AC3 | no |
| T8 | Gallery: no video, experimental or Exp badge; disabled item shows its reason | e2e auto (`gallery`) | AC4 | no |
| T9 | Disabled trigger source keeps the tooltip and `aria-describedby` coverage | e2e auto (`feedback`), UI check | AC1, regression | no |
| T10 | Search of `frontend/src` and `frontend/e2e` for video, experimental, the badge kind | manual search | AC5 | no |
| T11 | Search and read of PRD, accuracy, design, design prototype, rest of the repository; view `main-window.png` | manual | AC6 | no |
| T12 | Full e2e suite run by itself | e2e auto | regression | no |
| T13 | `npm run check` and `npm test` on the final tree | auto | definition of done | no |
| T14 | Yt, connected (stopped, running, roll) and disconnected: no `SW` badge next to `Interp`, no readline | e2e auto (`main-window`), UI check | AC7 | no |
| T15 | Each interpolation: the scope screen badge follows (`sin(x)/x SW`, `Linear SW`, `Dots`) | e2e auto (`main-window`), UI check | AC8 | no |
| T16 | Automatic interpolation: the `sin(x)/x` tooltip explains it, from app start and after a mode change | e2e auto (`main-window`), UI check | AC8 | no |
| T17 | Status bar: sample rate, record length, capture rate, dead time while running; alias warning at a slow time base | UI check, existing e2e and unit | AC9 | no |
| T18 | FFT and XY: readline in the Horizontal group, `Window` `SW` badge in FFT | e2e auto (`main-window`), UI check | AC10 | no |
| T19 | Really saved PNG from the Yt view: header reads `Time <value> <unit>  Fs <value> <unit>`, no Ts, no frame mode | manual (native Save dialog), e2e auto (`fft-axis-labels`) | AC11 | no |
| T20 | Unknown sample rate: header Fs shows the same mark as the status bar | e2e auto (`fft-axis-labels`), unit | AC11 | no |
| T21 | Saved PNG from FFT (real) and XY (e2e) has no time line, as before | manual, e2e auto | AC11, regression | no |
| T22 | `docs/design.md` and the design prototype follow the removal | manual | G4 bullet | no |
| T23 | 1024x720, 100 % text, Horizontal tab in Yt, FFT, XY: does #56 reproduce (observation only) | UI check | none (#56) | no |

Design states covered: ready, disconnected, roll (blocked, existing e2e and unit), edge, pulse. Disconnect during capture and empty states are not affected beyond the disabled group (T2, T3).

## Environment

Linux. Playwright Chromium and WebKit against the IPC stub. Debug build of 031c339 on a private Xvfb with isolated HOME, `SWEEPSCOPE_NO_HARDWARE=1` and USB hidden. No real 6254BC use.

For T14 to T23: debug build of 93c9766 on the same private display setup. T11 and T12 are rerun on the final state, T13 as well. T1 to T10 are not retested by hand: the new commits do not touch the Trigger group or gallery.

## Entry and exit criteria

Entry: developer handoff for 031c339. Exit: all cases run, no open bug caused by this change.

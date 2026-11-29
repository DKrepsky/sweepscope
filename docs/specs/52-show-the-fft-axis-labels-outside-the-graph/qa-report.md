# QA report: Show the FFT axis labels outside the graph (#52)

Build or commit: 60b026c (WP1 to WP3 merged), plus QA's uncommitted e2e changes
Date: 2026-11-29

## Summary
Verdict: **pass**. All 14 acceptance criteria are met with the simulator. No bug of this change is open. One minor observation outside this change was handed to the product manager.

Automated: `npm run check` pass; `npm run test` pass (Rust, and 1433 frontend tests); Playwright chromium and webkit 746 passed, 1 skipped, 1 failed (`gallery.spec.ts:354`, WebKit tooltip delay timing, passed 3 of 3 alone; the gallery tooltip is not touched by this change).

Real window: debug app, WebKitGTK, Xvfb, isolated HOME, `SWEEPSCOPE_NO_HARDWARE=1`, USB hidden. The connected 6254BC was not opened.

## Results
| Test ID | Result | Notes |
|---|---|---|
| T1 | pass | e2e; real window: 9 labels on their lines, `+10 dBV` top |
| T2 | pass | e2e (`87.5 mV`, `12.5 µV`); real window (`2.00 V` to `0.00 V`, `mV`) |
| T3 | pass | e2e; real window at 625 kHz, 250 kHz, 2.50 MHz, 1.25 kHz spans |
| T4 | pass | Real spectrum reaches the left and bottom edges; labels stay clear, none inside the frame |
| T5 | pass | e2e at pixel ratio 1, 1.25, 1.5, 2 |
| T6 | pass | e2e at 125, 150, 200 %; real window at 125, 150, 200 % at the content floor |
| T7 | pass | Real window 1440x900 and 1024x720, and 1024x720 at OS scale 200 % (`GDK_SCALE=2`). Widest level label 49 px in the 64 px gutter; about 2 px below the frequency labels inside the stage |
| T8 | pass | e2e resize and new ticks; real time base and dBV/Linear changes |
| T9 | pass | e2e positions at ratio 1, 1.5, 2; saved PNGs (992 wide, 1984 at ratio 2), no label clipped |
| T10 | pass | Screen box identical in Yt, FFT, XY at 1024x720 (571x457, and 512x410 with the Horizontal tab); padding back to 32 px; existing `screenshot.spec.ts` passes |
| T11 | pass | Saved XY PNG: trace and both rounded, bordered tags (`ctx.roundRect` works in WebKitGTK); no time-view items |
| T12 | pass | Saved Yt PNG with A+B: thin white math trace as on screen, `M  A+B  1 V/div` header line. With identical inputs A−B lies on the centre line, as on screen |
| T13 | pass | Saved FFT PNG with cursors on and Dots set: lines, no markers, `Time` or `Cursors` |
| T14 | pass | Real backend before the first capture: no frequency labels, level labels stay. The PNG part is e2e only: the real app disables Screenshot until there is data |
| T15 | pass | `µ` in time base, cursors, measurements, peak value, pulse width, PNG header and table; no `u` unit found in the window text |
| T16 | pass | Real window: `250 us`, `500us`, `300 µs`, `1 ms`, `500 us` accepted, `abc` rejected with a `µs` message. CSV, setup and recording formats: by diff only (no serialisation code changed) |
| T17 | pass | Stopped PNG at full intensity with `Frozen`; disconnected Yt and FFT PNGs dimmed; e2e pixel check |
| T18 | pass | Disconnected FFT: labels keep `color-text-muted`, opacity 1 |
| T19 | pass | e2e: labels stay when the channels are switched off |
| T20 | pass | e2e: gutter click places no marker; labels `aria-hidden`; no serious axe violation |
| T21 | pass | Peak marker at bin 0: triangle starts where the level labels end (x 193), no overlap |
| T22 | pass | See Summary |

## Bugs
| Bug | Severity | Status |
|---|---|---|
| None in this change | | |

Observation, not caused by this change (sent to `product-manager`): at 1024x720 with the Horizontal tab, the window content scrolls by 15 px in WebKitGTK in Yt, FFT and XY (content 666 px, view 651 px), and the `Fs` readout line is cut until scrolled.

## Test code changes (not committed)
- New `frontend/e2e/fft-axis-labels.spec.ts` (23 cases per browser).
- `frontend/e2e/support/tauri-stub.ts` and `frames.ts`: spectrum stream frames can be sent.
- `m3-analyse.spec.ts` and `m2-measure.spec.ts`: `us` fixtures and pattern changed to `µs` (fixes the known failure at `m3-analyse.spec.ts:318`).

## Not tested and why
- Real 6254BC: no hardware impact, not planned.
- Fractional OS scale (125 %, 150 %) in the real window: only 100 % and 200 % there; fractions are covered by browser pixel ratios.
- Auto-setup toast text, setup load warning and calibration offsets in the real window: `µ` there relies on the shared formatter and unit tests.
- CSV, setup and recording files were not written and compared.
- Roll mode PNG in the real window (time view path, unit tests only); persistence ghosts are out of scope.
- In-app text above 100 % in a window below the content floor (not named by the criterion).

## Screenshots and logs
Kept in `.claude/tmp/52/` (not committed): saved PNGs `png-{yt-run,yt-stopped,yt-disc,xy,fft-dbv,fft-linear,fft-math-cursors-dots,fft-stopped,fft-disc,fft-1024,fft-os200}.png` and window captures.

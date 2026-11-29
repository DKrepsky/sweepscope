# Test plan: Show the FFT axis labels outside the graph (#52)

## Scope and risks
All 14 acceptance criteria of #52 (AC1 to AC14 in the order of the issue). Design states: live, stopped, disconnected/offline, no spectrum data, `No spectrum` note, switch back to Yt/XY. Roll disables FFT (covered by existing M3 e2e).

Risks: wider mono font in WebKitGTK; `ctx.roundRect` (XY PNG tags) in WebKitGTK; fit at 1024x720 and OS scale 100 to 200 %; browser tests feed ticks through the IPC stub, so only the real window proves the backend texts. Persistence ghosts in the PNG are out of scope. No screenshot-comparison tests, no sleeping tests.

## Test cases
| ID | Given / when / then | Kind | Covers | Hardware needed |
|---|---|---|---|---|
| T1 | FFT dBV, shown: 9 level labels left of the frame, centred on grid lines, `+10 dBV` | e2e, UI check | AC1 | no |
| T2 | FFT Linear: same, with prefix units (`87.5 mV`, `12.5 µV`) | e2e, UI check | AC2 | no |
| T3 | FFT: 6 frequency labels below the frame on every second line, first flush left, last flush right | e2e, UI check | AC3 | no |
| T4 | Labels and traces: no label box intersects the screen box, trace canvases stay inside it; spectrum covering the edges in the real window | e2e, manual | AC4 | no |
| T5 | 1024x720 at pixel ratio 1, 1.25, 1.5, 2: labels inside the stage, no overlap with each other or other text | e2e | AC5 | no |
| T6 | In-app text 100 to 200 % at the content floor size: same checks | e2e | AC5 | no |
| T7 | Real window at 1024x720 and larger: fit with the WebKitGTK font | manual | AC5 | no |
| T8 | Resize and new ticks (time base, scale, span): texts update, stay aligned, graph does not move on a text change | e2e, manual | AC6 | no |
| T9 | Screenshot button in FFT: PNG 992 wide layout, label texts drawn outside the graph, none clipped, ratios 1 to 2 | e2e, manual (saved PNG) | AC7 | no |
| T10 | FFT then Yt/XY: no FFT labels, screen box and padding as before; Yt PNG unchanged | e2e, manual | AC8 | no |
| T11 | XY PNG: XY trace and both scale tags (rounded, bordered), no trigger markers, `Time` or `Cursors` line | e2e, manual (saved PNG) | AC9 | no |
| T12 | Math shown in Yt, PNG: math trace and math header line | manual (saved PNG), e2e (header) | AC10 | no |
| T13 | FFT PNG with cursors and Dots set in Yt: no trigger markers, `Time`, cursor lines or `Cursors` | e2e, manual | AC11 | no |
| T14 | FFT with no data: no frequency labels on screen and in PNG, level labels stay, graph does not move | e2e, manual (real backend) | AC12, design state | no |
| T15 | µ in cursors, pulse width, readouts, measurements and PNG; no `u` unit anywhere in the window | manual, e2e fixtures | AC13 | no |
| T16 | Typing `500 us` and `500us` works; CSV, setup and recording files unchanged | e2e, manual, code diff check | AC13 | no |
| T17 | Stopped connected: PNG traces at live intensity, `Frozen` kept; disconnected: dimmed like the screen | e2e (pixels), manual | AC14 | no |
| T18 | FFT disconnected: labels keep full colour | e2e, manual | design state | no |
| T19 | `No spectrum` note (channel off): labels stay | e2e | design state | no |
| T20 | Click in a gutter places no peak marker; labels are `aria-hidden` and add no Tab stop; axe in FFT with labels | e2e | design | no |
| T21 | Peak marker at bin 0 clears the level labels | manual | AC5 | no |
| T22 | Full Playwright suite, `npm run check` and `npm run test` at the root | e2e auto | regressions | no |

## Environment
Playwright chromium and webkit with the Tauri IPC stub, on spare ports. Real window: debug build, Vite on a spare port, Xvfb, isolated HOME, `SWEEPSCOPE_NO_HARDWARE=1` and USB hidden with `unshare -rm` (a real 6254BC is plugged in and must not be touched). Simulator only; no hardware case.

## Entry and exit criteria
Entry: WP1 to WP3 merged. Exit: every case run or listed as not tested; pass needs all acceptance criteria met and no open bug of this change.

# QA report: Remove the Text size setting: single text size (#64)

Build or commit: 7f4c4ab (`feat/64-remove-the-text-size-setting`); first round on 67b7a6a
Date: 2026-12-03

## Summary
Verdict: pass

All six acceptance criteria pass, including the tooltip criterion added in the fix round (AC6). BUG-43 is closed. No open
QA bugs against #64. `cargo deny` passes again. One older WebKit scroll defect on the sidebar pin `+` is listed below; it
is the same before the fix and does not block.

| Acceptance criterion | Result |
|---|---|
| AC1 no Settings button, no Text size control | pass |
| AC2 no saved value: today's 100 % | pass |
| AC3 saved 125, 150, 200 %: 100 %, no warning or error | pass (stub for all three; real restart with 200 %, also on 7f4c4ab) |
| AC4 layout adapts as today at 100 % | pass |
| AC5 documents offer no text size change | pass |
| AC6 1024x720, pointer on `Screenshot`: tooltip fully visible, no scrollbar | pass (real WebKitGTK app and e2e) |

## Results
| Test ID | Result | Notes |
|---|---|---|
| T1 | pass | e2e, both browsers; menus read in the real app |
| T2 | pass | 1024x720 and 1920x1080; `Screenshot` last, drawer button after it at W3 |
| T3 | pass | e2e |
| T4 | pass | Real app, empty config: differs from `main` only at the toolbar's right end (pixel diff, both sizes) |
| T5 | pass | e2e 125, 150, 200 |
| T6 | pass | e2e: 100, unreadable JSON, unknown percent, unknown version |
| T7 | pass | Control: `main` with the seeded file starts at 200 %, so the file is read |
| T8 | pass | Two real restarts: 100 %, no Toast or Banner, no app error in the log (only Xvfb, EGL and portal noise) |
| T9 | pass | Pinned measurements saved next to the old entry; entry left unchanged; next start still 100 % |
| T10 | pass | Truncated `settings.json`: 100 %, no message. Not compared with `main` (the frontend no longer reads the file for text size) |
| T11 | pass | 25 sizes (640x450 to 3840x2160), Chromium and WebKit: tier, font size, scroll size, screen rect and all elements outside the toolbar identical; `Settings` gone, items after the spacer 41 px further right |
| T12 | pass | e2e live resize, six sizes |
| T13 | pass | Existing tests pass; width tier rows converted by the stated rule with the same expected tiers |
| T14 | pass | e2e Chromium (WebKit skipped: no button tabbing by default) and real app: Screenshot, then scope screen |
| T15 | pass | e2e 1440x900, 1024x720, 640x450 |
| T16 | pass | File and Persist menus by e2e; drawer by the existing tier test |
| T17 | pass | Real window 1440x900, 1920x1080, resized to 1024x720 |
| T18 | pass | Yt, XY, FFT and disconnected at 1024x720. Roll: existing e2e only (toolbar fit in roll mode) |
| T19 | partly run | Real app: disconnected, then `Use simulator`, connects. A disconnect during capture was not run in the real app |
| T20 | pass | `GDK_SCALE=2`: UI doubled, same layout as 1440x900 logical |
| T21 | pass | First round failed on BUG-43; retested in T27 and T28. PNG saved and checked on 7f4c4ab |
| T22 | pass | prd 8.4, design.md, architecture.md, ADR 0005, README, prototype and its picture |
| T23 | pass | Greps 1 to 3 as listed; grep 4: no new unused warnings (`svelte-check` 0 warnings) |
| T24 | pass | 7f4c4ab: `npm run check` 0; `npm test` 0 (Rust 1287 passed, 3 ignored; frontend 1407; tools 48). Full e2e: 883 passed, 3 skipped, 2 failed under load (graph 33 ms budget in Chromium, Badge tooltip timing in WebKit); both pass alone with `--workers=1` (Badge 5 of 5) |
| T25 | pass | 7f4c4ab: `cargo deny` ok; `cargo audit` exit 0, 3 allowed warnings (chrono, glib, proc-macro-error); `npm audit` root and frontend 0. First round failed on the yanked `pin-project-lite` 0.2.18 |

New e2e file `frontend/e2e/single-text-size.spec.ts` (28 cases: 26 pass, of which 4 are the expected BUG-43 failures;
2 skipped in WebKit). It was added after the full run and run on its own; lint, format, typecheck and test names pass.
| T26 | pass | e2e in `single-text-size.spec.ts`, both browsers; `test.fail` removed |
| T27 | pass | Real app 1024x720: disabled and enabled `Screenshot` and the drawer tooltip whole. Burst of 80 captures over 36 s after hovering `Screenshot`: no scrollbar; the same method on the pin `+` caught one in 16 frames |
| T28 | pass | Real app 1440x900, Tab focus: whole tooltip; Ctrl+P saved a correct PNG |
| T29 | pass with a note | Chromium and WebKit, 1920x1080 to 640x450: only tooltips that ran past the right edge moved. All on-screen ones are inside the window. Note: in WebKit the sidebar still gains 260 px sideways scroll with the pin `+` tooltip (also on 67b7a6a) |
| T30 | pass | T24, T25; real app rebuilt with the new lockfile starts at 100 % with a saved 200 % entry, runs, saves a PNG; the new live resize and XY cases pass in the full run |

T1 to T20, T22 and T23 are first-round results on 67b7a6a. The automated ones ran again in the full e2e and `npm test` on
7f4c4ab; the manual and real-window ones were not repeated, except T8 (one restart) and T17 (1024x720, 1440x900). The fix
round changes `ui/Tooltip`, two internal declarations, tests and one lockfile entry.

## Bugs
| Bug | Severity | Status |
|---|---|---|
| BUG-43: `Screenshot` tooltip cut off at the right window edge, scrollbar while hovering | minor | fixed in 7f4c4ab, retested, closed |

Not caused by this change (handoff to product-manager):
- WebKit: after the sidebar pin `+` tooltip, the sidebar keeps 260 px of sideways scroll (Playwright WebKit); in the real
  app a horizontal scrollbar shows for a few seconds. The tooltip itself is now whole. Hypothesis: WebKit keeps the
  scroll area from the first left-aligned layout that the fix measures.
- The channel `POS` value is clipped at 1440x900.

## Not tested and why
- Real 6254BC: connected to the machine, but the change does not touch the device. USB was hidden from every app run.
- Release build and packages: debug build with the Vite dev server only. The CSP check ran on the production bundle (e2e).
- Real fractional OS scales (125, 150 %) and real window managers: Xvfb with openbox only.
- Disconnect during capture and roll mode in the real window: no way to unplug the simulator from the UI.
- Start-up flash before the first layout: not measurable here; the viewport is read synchronously (code reading).
- Tooltip side when its text or the window size changes while it is open: the side is chosen when it opens (code reading).

## Screenshots and logs
Kept in `.claude/tmp/64/` (not committed).

# QA report: Remove the Text size setting: single text size (#64)

Build or commit: 67b7a6a (`feat/64-remove-the-text-size-setting`), plus the uncommitted QA files
Date: 2026-12-03

## Summary
Verdict: pass with known issues

All five acceptance criteria pass. One minor bug is open (BUG-43, tooltip). Separately, `cargo deny` fails on a yanked
crate that this change did not introduce.

Before release (G4 and merge):
1. BUG-43 fixed and retested, or the human or PM accepts or defers it (definition of done: no open QA bugs).
2. `cargo deny check` passes again (`pin-project-lite` 0.2.18 is yanked); CI would fail.

| Acceptance criterion | Result |
|---|---|
| AC1 no Settings button, no Text size control | pass |
| AC2 no saved value: today's 100 % | pass |
| AC3 saved 125, 150, 200 %: 100 %, no warning or error | pass (stub for all three; real restart with 200 %) |
| AC4 layout adapts as today at 100 % | pass |
| AC5 documents offer no text size change | pass |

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
| T21 | fail (BUG-43) | Tab, focus ring and Ctrl+P dialog pass; the `Screenshot` tooltip is cut off. Saving the PNG was not done (dialog cancelled) |
| T22 | pass | prd 8.4, design.md, architecture.md, ADR 0005, README, prototype and its picture |
| T23 | pass | Greps 1 to 3 as listed; grep 4: no new unused warnings (`svelte-check` 0 warnings) |
| T24 | pass | `npm run check` 0; `npm test` 0 (Rust 1287 passed, 3 ignored; frontend 1404; tools 48). Full e2e: 851 passed, 1 skipped, 2 failed under load (graph 33 ms budget in Chromium, Badge tooltip timing in WebKit); both pass alone with `--workers=1` |
| T25 | fail (not caused by #64) | `cargo deny`: advisories FAILED (yanked crate). `cargo audit` exit 0 with 4 allowed warnings; `npm audit` root and frontend: 0 |

New e2e file `frontend/e2e/single-text-size.spec.ts` (28 cases: 26 pass, of which 4 are the expected BUG-43 failures;
2 skipped in WebKit). It was added after the full run and run on its own; lint, format, typecheck and test names pass.

## Bugs
| Bug | Severity | Status |
|---|---|---|
| BUG-43: `Screenshot` tooltip cut off at the right window edge; horizontal scrollbar while hovering at 1024. The cause (tooltips never flip) is older; moving the button made it worse | minor | open, sent to developer-1 |

Not caused by this change (handoff to product-manager): the yanked crate; other right-edge tooltips; the clipped `POS`
value at 1440x900; `.claude/agents/qa.md` still mentions text-scale variations.

## Not tested and why
- Real 6254BC: connected to the machine, but the change does not touch the device. USB was hidden from every app run.
- Release build and packages: debug build with the Vite dev server only. The CSP check ran on the production bundle (e2e).
- Real fractional OS scales (125, 150 %) and real window managers: Xvfb with openbox only.
- Disconnect during capture and roll mode in the real window: no way to unplug the simulator from the UI.
- Start-up flash before the first layout: not measurable here; the viewport is read synchronously (code reading).

## Screenshots and logs
Kept in `.claude/tmp/64/` (not committed).

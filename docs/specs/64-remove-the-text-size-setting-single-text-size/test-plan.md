# Test plan: Remove the Text size setting: single text size (#64)

## Scope and risks
A removal. Production changes are frontend only. Build under test: 67b7a6a; fix round: 7f4c4ab (T26 to T30, new tooltip criterion AC6).

Risks:
- Sizes at 100 % change by accident while the root font parameter is removed from layout and screen sizing code.
- Start-up now mounts without an IPC round trip: wrong first tier or flash.
- A saved text size still applies, or produces a message.
- Coverage lost when text scale cases were converted or deleted.
- Toolbar right end after the pinned zone is gone: padding, scrolling below the floor, tab order.
- Escape handling and popovers after `AnchoredPopover` is deleted.
- The change is dead or different in the real window (WebKitGTK).

## Test cases
| ID | Given / when / then | Kind | Covers criterion | Hardware needed |
|---|---|---|---|---|
| T1 | Given the main window, when the toolbar, menus and drawer are read, then no `Settings` button and no `Text size` control | e2e auto | AC1 | no |
| T2 | Given the real app at 1024x720 and 1920x1080, when the toolbar is looked at, then no Settings button; `Screenshot` ends the toolbar | UI check | AC1 | no |
| T3 | Given no stored entry, when the app starts, then the root font size is 16 px | e2e auto | AC2 | no |
| T4 | Given the real app with an empty config folder, when started, then it looks as `main` does at 100 % | UI check | AC2 | no |
| T5 | Given a stored entry of 125, 150, 200 %, when the app starts, then 16 px, no alert, Toast or console error, entry not read | e2e auto | AC3 | no |
| T6 | Given a stored entry of 100 %, unreadable JSON, unknown value or unknown version, when started, then the same as T5 | e2e auto | AC3, design Workflow | no |
| T7 | Control: given `settings.json` with a 200 % entry in an isolated config folder, when the `main` frontend starts, then it shows 200 % (proves the seeded file is read) | manual | AC3 | no |
| T8 | Given the same file, when the new real app starts and restarts, then 100 %, no Toast or Banner, no error in the log, entry left in the file | manual | AC3 | no |
| T9 | Given the stale entry, when another UI state is saved (pins or cursors), then saving works, and a restart still shows 100 % | manual | AC3 | no |
| T10 | Given a corrupt `settings.json`, when started, then 100 % and no message about text size (compare with `main`) | manual | design Workflow | no |
| T11 | Given a matrix of window sizes (floor, tier thresholds, below floor, 4K, ultrawide), when `main` and the branch are measured, then screen, region and toolbar rects match, except the removed button and spacer | e2e script (before/after) | AC2, AC4 | no |
| T12 | Given one open window, when it is resized across tiers, then the layout equals a fresh load at that size | e2e auto | AC4, AC-L3 | no |
| T13 | Given the existing tier, threshold and floor tests, when run, then they pass; converted cases keep their expectations | e2e auto + diff check | AC4 | no |
| T14 | Given W1/W2, when tabbing from `Screenshot`, then the next stop is in the scope screen; at W3 the drawer button follows `Screenshot` | e2e auto | design Accessibility | no |
| T15 | Given a window below the floor, when the content is scrolled to the right end, then `Screenshot` and the drawer button are reachable, normal edge padding, nothing sticky | e2e auto | design Layout | no |
| T16 | Given the drawer, File menu and Persist menu, when Escape is pressed, then each closes | e2e auto | regression | no |
| T17 | Given the real window at start sizes 1024x720 and 1920x1080 and after resizing, then the layout adapts, no clipping | UI check | AC4 | no |
| T18 | Given FFT, XY, roll and disconnected states in the real app at 1024x720, then the toolbar has no gap artefact and the layout is as on `main` | UI check | AC1, AC4, disconnect and empty states | no |
| T19 | Given a disconnect during capture (simulator unplug), then no change in behaviour; reconnect works | manual | edge | no |
| T20 | Given OS scale 200 % (`GDK_SCALE=2`), when started, then the UI is enlarged by the OS scale and the layout adapts | UI check | design journey | no |
| T21 | Given the real app, when Tab, Enter and Ctrl+P are used at the toolbar end, then focus is visible and the screenshot dialog opens | manual | keyboard | no |
| T22 | Given `prd.md`, `design.md`, `architecture.md`, ADR 0005, README and the prototype, when read, then none offers a text size change | manual | AC5 | no |
| T23 | Given the work plan greps 1 to 4, when run, then only the listed hits | manual | done criterion | no |
| T24 | `npm run check`, `npm test`, full e2e | auto | definition of done | no |
| T25 | `cargo deny`, `cargo audit`, `npm audit` | auto | definition of done | no |
| T26 | Given 1024x720 and 1440x900, when `Screenshot` is hovered, then the tooltip is inside the window and nothing scrolls sideways | e2e auto | AC6, BUG-43 | no |
| T27 | Given the real app at 1024x720, when `Screenshot` (disabled and enabled) and the drawer button are hovered, then the whole tooltip shows and no scrollbar appears, also briefly (burst capture with a positive control) | UI check | AC6, BUG-43 | no |
| T28 | Given the real app at 1440x900, when `Screenshot` is focused by Tab, then the whole tooltip shows; Ctrl+P saves a PNG | manual | BUG-43, keyboard | no |
| T29 | Given every tooltip at five sizes, with and without drawer, when HEAD is compared with 67b7a6a, then only tooltips that ran past the right edge moved, and none on screen is cut or adds scroll | e2e script (before/after) | BUG-43 neighbours | no |
| T30 | Given the lockfile bump and review fixes, when the gates, the full e2e and a real restart run, then all pass | auto, manual | fix round | no |

## Environment
Simulated device (`SWEEPSCOPE_SIMULATOR=1`), Linux, Chromium and WebKit (Playwright) with the Tauri stub, and a debug
build of the real app under Xvfb with isolated HOME and XDG folders. A real 6254BC is plugged into the machine; the
feature does not touch the device, so USB is hidden from every app run (`SWEEPSCOPE_NO_HARDWARE=1`, `unshare -rm`).

## Entry and exit criteria
Entry: developer handoff received, branch clean. Exit: every case run or listed as not tested; no open blocker or major bug.

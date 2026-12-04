# Test plan: Tooltips run off the bottom of the window and come in two styles (#66)

## Scope and risks

Frontend only: `ui/Tooltip` becomes the one tooltip (top layer, placed in window coordinates, box-less host). No hardware, backend or IPC change.

Risks: layout shift from the box-less host and the `justify-self` rules added to `Button` and `Badge`; hint text lost or changed while moving from `title`; a tip left open or drawn over menus and dialogs now that it is in the top layer; two tips at once; drag geometry of markers and cursors (the track is now the grandparent); WebKitGTK behaviour that Chromium does not show (Popover API, events through `display: contents`).

## Test cases

Criteria: AC1 flips above, AC2 below when room, AC3 inside window at both sizes, AC4 same text and no system or second tooltip, AC5 keyboard focus and `Esc`, AC6 one component, AC7 no readout placeholder.

| ID | Given / when / then | Kind | Covers criterion | Hardware needed |
|---|---|---|---|---|
| T01 | Given a control with no room below, when its tooltip opens, then it is above the control and whole (status bar items, calibration tag, bottom dock controls) | e2e auto, UI check | AC1 | no |
| T02 | Given a control with room below, when its tooltip opens, then it is below, gray, `space-2` gap | e2e auto, UI check | AC2 | no |
| T03 | Given the Math row at 1024x720, when each of its hints opens, then it is whole, inside the window and does not cover its control | e2e auto, manual | AC1, AC3 | no |
| T04 | Given 1024x720 and 1920x1080, when every hint in Yt, XY, FFT, drawer, disconnected and menu states is hovered, then one tooltip shows, inside the window, no scrollbar | e2e auto, manual | AC3 | no |
| T05 | Given the same states on `main` and on the branch, when every hint is collected, then no text was lost or changed | e2e auto (temporary comparison) | AC4 | no |
| T06 | Given the same states, when the DOM is read, then no element has a `title` | e2e auto | AC4, AC6 | no |
| T07 | Given the real WebKitGTK window, when Interp, toggles, status items, handles and tag are hovered, then only the gray tooltip appears, also after 2 s (no system tooltip) | manual | AC4 | no |
| T08 | Given nested hints (Math chip and `Mixed` badge), when the inner one is hovered, then only it shows; back on the chip, the chip hint returns | e2e auto | AC4 | no |
| T09 | Given every focusable control with a hint, when it gets keyboard focus, then the tooltip shows at once, describes it, and `Esc` closes it | e2e auto, manual | AC5 | no |
| T10 | Given a tooltip open by focus, when another is opened by hover, then only the new one shows | e2e auto | AC4 | no |
| T11 | Given a button that opens a menu or dialog, when it is clicked, then no tooltip is left over the menu or dialog | e2e auto, manual | AC4 | no |
| T12 | Given the calibration dialog, when `Esc` is pressed with and without an open tooltip, then the dialog behaves as on `main` | e2e auto | AC5 | no |
| T13 | Given a disabled marker or cursor, when hovered or focused, then the reason shows beside it, inside the window; `Esc` closes | e2e auto, manual | AC1, AC5, AC6 | no |
| T14 | Given an enabled marker and cursor, when dragged and stepped by keyboard, then they follow the pointer as before | e2e auto (existing), manual | regression | no |
| T15 | Given the calibration tag in calibrated, not calibrated and unavailable state, when hovered or focused, then the one tooltip shows above, right aligned; unavailable is focusable and does not open the dialog | e2e auto, manual | AC5, AC6 | no |
| T16 | Given XY and FFT, when the readout line is hovered, then nothing appears | e2e auto, manual | AC7 | no |
| T17 | Given the source tree, when searched, then no second tooltip implementation, `title` hint or `role="tooltip"` exists outside `ui/tooltip`; the lint guard fails on a violation | manual, unit (existing) | AC6 | no |
| T18 | Given `main` and the branch, when element rectangles are compared in all states at 1024x720, 1440x900 and 1920x1080, then nothing moved except the trigger slope row by 1-2 px | e2e auto (temporary comparison) | no visible change | no |
| T19 | Given the real window on `main` and on the branch, when screenshots are compared at 1024x720 and 1920x1080, then no visible shift | manual | no visible change | no |
| T20 | Given a tooltip open, when the window is resized or the device disconnects, then no stray, duplicate or off-window tooltip stays | e2e auto, manual | AC3 | no |
| T21 | Given a window below 1024x720 (scroll tier), when a hint opens near an edge or the page is scrolled, then it stays inside the window | e2e auto | AC3 | no |
| T22 | Quality gate: `npm run check`, `npm test`, full e2e Chromium and WebKit | auto | definition of done | no |
| T23 | Given a tooltip shown, or still pending, whose hint is removed, when the pointer has left and the hint returns, then no tooltip appears without a new hover or focus (code review finding 1, BUG-44; retest after the fix) | e2e auto (`tooltip-qa.spec.ts`, "a hint that goes away") | AC4 | no |
| T24 | Given a hint that appeared under keyboard focus, when `Esc` is pressed, another hint is hovered, or focus leaves, then it closes and stays closed and the other hint can show; removed and returned under the same focus, it shows once more (code review blocker on 12c9fb1, BUG-46) | manual in the real window (hint through roll mode by the Time/div wheel), e2e auto (`tooltip-qa.spec.ts`, "a hint that goes away") | AC4, AC5 | no |
| T25 | Given a focused number field, when it becomes disabled with a reason and is enabled again, then it is the same field, keeps focus, shows the reason and takes typing without a click | manual in the real window (pulse width, roll mode), unit (existing) | AC5 | no |

## Environment

Simulated device only (hardware disabled and USB hidden for the real app). Linux, Xvfb with isolated HOME; Chromium and WebKit through Playwright; real app: Tauri debug build of the branch head on WebKitGTK. Real 6254BC: not needed.

## Entry and exit criteria

Entry: developer handoff received, branch head 65eba27. Exit: every case run or listed as not tested; verdict "pass" only with no open bug against an acceptance criterion and a green gate.

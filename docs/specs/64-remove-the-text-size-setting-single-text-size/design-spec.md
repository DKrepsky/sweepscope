# Design spec: Remove the Text size setting: single text size (#64)

## Goal and user journey
A bench user wants one predictable layout. They start the app and work; there is nothing to choose about text size.
Someone who needs a larger UI uses the OS display scale (accepted loss, see the issue).

## Workflow
Start-up looks the same in every case: today's 100 % (1 rem = 16 CSS px).

| Stored value | Result |
|---|---|
| none | 100 % |
| 100, 125, 150 or 200 % | 100 %; no Toast, Banner or error |
| unreadable or unknown version | 100 %; same |

No new states. Empty, loading, disconnected and offline views do not change. The setting never depended on the device.

## Layout and interaction
Toolbar, right end, before and after:

```
before  ... [Cursors][Math][Ref] | [Record][File v][Screenshot] | [Settings]   <- last one pinned (sticky)
after   ... [Cursors][Math][Ref] | [Record][File v][Screenshot]
```

- Removed: the `Settings` button, its popover (title `Settings`, `Text size` segmented 100/125/150/200 %), and the
  pinned right-edge zone with its separator and sticky behaviour.
- `Screenshot` is the last toolbar item, with the toolbar's normal edge padding. The freed width goes to the existing
  spacer between `View` and `Tools`. No item moves into the gap and no placeholder is left.
- Below the content floor `Screenshot` scrolls with the content, like the other toolbar items. Nothing needs to stay pinned.
- Tiers, thresholds, collapse order, toolbar height, label hiding and the screen minimum are unchanged.
- No wireframe: a removal with no visual choice. `docs/design-prototype/index.html` and `main-window.png` are updated.

## Design system impact
- Tokens: none added, changed or removed. Sizes stay in rem.
- Components: none added. `Button` and `Segmented` stay. The app-level `AnchoredPopover` has no other
  user (deletion is an engineering matter).
- `ui/Tooltip` changed (bug fix): a tooltip that would pass the window's right edge hangs from the control's right edge instead (for example on `Screenshot`, now the last toolbar item); no new props.
- Icons: `settings` leaves the v1 set (no other use).
- `docs/design.md`: principle 6, 3.1, 3.2 (one text size; example table has only that size; M4 C-6 known limit removed),
  3.3, 7, 8.5, AC-L1 to AC-L3 (AC-L2b removed), 11, Q-E12 and Q9 void. No file in `docs/design-system/` is affected.

## Content
Removed strings: `Settings` (button, tooltip, popover title), `Text size`, `100 %` to `200 %` options, and the Toast
`Text size changed but could not be saved. It resets when the app restarts.` No new strings.

## Accessibility
- Tab order: `Screenshot` is the last toolbar stop; the next is the scope screen.
- Text size is fixed; legibility minimums (design.md 8.5) and contrast are unchanged. OS display scaling remains.

## Acceptance mapping
| Criterion | Design |
|---|---|
| No Settings button and no `Text size` control | Layout and interaction; Content |
| No saved value: today's 100 % | Workflow |
| Saved 125, 150, 200 %: 100 %, no warning or error | Workflow |
| 1024x720 or larger: layout adapts as today at 100 % | Tiers and thresholds unchanged |
| PRD, design, architecture do not offer a text size change | design.md done; `prd.md` 8.4, `architecture.md` and ADR 0005 listed below |

## Open questions and decisions
Decisions:
- No replacement control, hint or one-time notice for users who had a larger size.
- Stored value is ignored, with no migration message (removing or keeping the stored entry is engineering's choice).
- Whole pinned zone goes, not only the button: its sole purpose was keeping the setting reachable.
- Brand and label breakpoints stay as they are although the toolbar gained room.
- The window-below-floor scroll behaviour (AC-L2) stays for small displays and window managers that ignore the minimum.
- AC-L2b is deleted and not renumbered.

For engineering (after G2):
- Not yet updated: `docs/prd.md` 8.4 (drop "scalable fonts"); `docs/architecture.md` 4.5 table (presentation state list),
  5 (`Text scale` bullet) and Q-E12; `docs/adr/0005` context, decisions 1 to 3 and alternatives.
- "100 %" means the root font size is left at the webview default, as today.
- Tests use the text scale to reach small rem sizes and use the failed text-size save as the warning Toast example; they
  need smaller windows and another warning (for example a setup loaded with changes).
- The toolbar comment about keeping the text size reachable goes with the pinned zone.

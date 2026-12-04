# Design spec: tooltips stay in the window and come in one style (#66)

## Goal and user journey
A bench user hovers or tabs to a control to read its unit, range or the reason it is disabled. The hint must be readable wherever the control sits (Math row, status bar, graph handles) and always look the same.

## Workflow
Hidden -> (hover 500 ms, or keyboard focus at once) -> shown, placed -> (pointer leaves, focus leaves, `Esc`) -> hidden. Disabled, offline and disconnected controls behave the same; their tooltip gives the reason. An element with no text has no tooltip.

## Layout and interaction
Rules are in [`design-system/tooltip.md`](../../design-system/tooltip.md): placement (below, else above; inside the window; never clipped; no scrollbar), one tooltip at a time, timing.

No prototype: the gray style is unchanged and there is no visual choice.

### One tooltip component

`ui/Tooltip` draws every tooltip in the frontend. No system tooltip is used, and the separate renderings in `Marker`, `Cursor` and `CalibrationTag` are removed, not restyled.

| Element, hint through `ui/Tooltip` (text unchanged) | Anchor | Keyboard focus |
|---|---|---|
| Interp options | the option button, not its inner label | yes |
| Pulse width condition names | the option button | yes |
| Trigger accuracy note (Pulse) | the Type control as a whole; a disabled option's reason wins over it | yes, from either option |
| Channel toggle `1`-`4`, Math toggle `M` | the toggle | yes |
| Unavailable calibration tag | the tag; `aria-disabled` instead of `disabled`, so it can be focused | yes |
| Disabled markers | the handle, preferred side as in #62; on hover as well as focus; own reason rendering and `title` removed | yes, `Esc` closes |
| Calibration tag (calibrated, not calibrated) | the tag, above, right edges aligned, as today; same rich content through the `content` snippet; own rendering removed | yes |
| Disabled cursors | the line, at its middle: vertical line, right of it, else left; horizontal line, below, else above | yes |
| Status bar: connection, Fs (hint or alias message), Capture | the item | no (hover only, as today) |
| Math scale chip | the chip; a hovered `Mixed` badge shows only its own | no |
| `Time/div` label (XY, FFT) | the label | no |

The readout line under Horizontal (XY, FFT) loses its placeholder hint ("Slot: effective sample rate. Value is illustrative."); the line itself is unchanged and gets no tooltip.

No `title` attribute used as a hint remains in the application (the development gallery is excluded). Wrapping an element must not change its size or position, including the ellipsis of the Math chip.

## Design system impact
- Tokens: none added; existing tooltip tokens.
- `ui/Tooltip`: placement and single-instance rules; gains the `content` snippet, `side` and `align` (tooltip.md). New file `design-system/tooltip.md`.
- `ui/Segmented`: `SegmentedOption` gains `tooltip?: string`; `disabledReason` takes precedence when disabled.
- `ui/ConnectionItem`: prop `title` removed; the page wraps it in `Tooltip`.
- `ui/Marker`, `ui/Cursor`, `CalibrationTag`: use `ui/Tooltip`; their own tooltip markup, styles, timers and `Esc` handling are removed.

## Content
No text is added or reworded; one placeholder hint (readout line) is removed.

## Accessibility
- No new tab stops except the unavailable calibration tag.
- A focusable control is described (`aria-describedby`) by its visible tooltip. Hints on non-focusable items stay available to screen readers, as `title` made them.
- `Esc` closes any open tooltip. Colours and contrast unchanged.

## Acceptance mapping

| Criterion | Design |
|---|---|
| Does not fit below: opens above, fully visible | tooltip.md, Placement |
| Room below: opens below as today | tooltip.md, Placement (default) |
| 1024x720 and 1920x1080: inside window, not cut off, no scrollbar | tooltip.md, Placement (window, not panel, is the boundary) |
| Same text, gray, no system or second tooltip | table above; tooltip.md, One at a time |
| One component draws every tooltip, handles and calibration tag included | One tooltip component |
| No placeholder tooltip on the XY or FFT readout line | note under the table |
| Keyboard focus shows, `Esc` closes | tooltip.md, States; table column "Keyboard focus" |

## Open questions and decisions
Decided by the human: open upwards when it does not fit below; gray is the only style; one tooltip component only; the readout placeholder hint is removed. Approved at G2 on that condition. Other low-risk decisions are in the rules above.

For Staff Engineer: how `ui/Tooltip` attaches to absolutely positioned handles and lines without changing their layout or drag geometry; how to escape clipping and transformed ancestors (for example the top layer, also inside the modal dialog and above menus). E2E tests that assert `title` need updating (`graph`, `main-window`, `m3-analyse`, `m4-polish`).

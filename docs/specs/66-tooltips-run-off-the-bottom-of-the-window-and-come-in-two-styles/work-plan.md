# Work plan: #66

Paths are under `frontend/`. Branch `fix/66-tooltips-run-off-the-bottom-of-the-window-and-come-in-two-styles`.

## Work packages

WP1 first. WP2 and WP3 then run in parallel (disjoint files). WP4 last.

| WP | Owner | Files | Depends | Done when |
|---|---|---|---|---|
| 1 Core | developer-1 | `src/ui/tooltip/*`, `src/ui/{segmented,button,run-button,number-field,menu,badge,measurement-matrix}/*`; `src/pages/main-window/ReasonStepper.svelte`; the status chips in `Toolbar.svelte`; every `<Button title=` call site (rename only: `Toolbar`, `ChannelRow`, `MathRow`, `CursorsPanel`, `MeasurementsPanel`, gallery) | - | New API and tests green; no `{#if tip}` wrapper branches left; no layout change |
| 2 Handles and tag | developer-1 | `src/ui/{marker,cursor}/*`; `src/pages/main-window/CalibrationTag.{svelte,test.ts}`, `ScopeStage.test.ts`, `MainWindow.actions.test.ts` line asserting the marker `title`; `e2e/{graph,marker-gutters,marker-gutters-qa}.spec.ts`; `e2e/m4-polish.spec.ts` (calibration tag asserts) | 1 | Own tooltip markup, CSS, timers, `Esc` handlers gone |
| 3 Title hints | developer-2 | `src/ui/connection-item/*`; `src/pages/main-window/{MainStatusBar,ScaleStrip,HorizontalGroup,TriggerGroup,MathRow,ChannelRow}.svelte` and their tests (`ScaleStrip`, `HorizontalGroup*`, `MainWindow.alias`, the toggle `title` case in `MainWindow.actions.test.ts`); `e2e/{main-window,m3-analyse}.spec.ts` | 1 | No `title` attribute on any HTML element outside the gallery |
| 4 Guard | developer-1 | `eslint.config.js`, `tools/lint-rules.test.ts`, `tools/lint-fixtures/src/**`, `e2e/tooltip.spec.ts` (new) | 2, 3 | `npm run check`, `npm test`, e2e green |

`MainWindow.actions.test.ts` is shared by WP2 and WP3: developer-2 owns the file; developer-1 asks developer-2 to change the marker assertion.

## Shared signatures (fixed)

```ts
// ui/tooltip
interface TooltipProps {
  text?: string;                    // neither text nor content (or ''): no tooltip, children only
  content?: Snippet;                // rich, non-interactive; wins over text
  side?: 'bottom' | 'top' | 'right';        // default 'bottom'
  align?: 'start' | 'end' | 'center';       // default 'start'; used for top and bottom
  delay?: number;                   // default 500
  describe?: boolean;               // wrapped element is not focusable: also render text visually hidden
  anchor?: string;                  // CSS selector inside the wrapped element to place against (default: first element child)
  children: Snippet;
}
// ui/tooltip/placement.ts
placeTooltip(anchor: Rect, tip: { width; height }, viewport: { width; height },
             side, align, gap): { left: number; top: number }
// ui/segmented
SegmentedOption { ...; tooltip?: string }   // disabled: disabledReason ?? tooltip; else tooltip
// ui/button
ButtonProps.title -> tooltip
```

## Tooltip behaviour notes (WP1)

- Host: always rendered, `display: contents`, carries `data-tooltip` only while it has a hint.
- Ownership: an event belongs to the host that is `target.closest('[data-tooltip]')`. Use bubbling `mouseover` / `mouseout` (check `relatedTarget`) and `focusin` / `focusout`, not `mouseenter` on the box-less host. An inner hint hides the outer one; back on the outer area, the outer timer starts again. A host without a hint (disabled option absent) leaves the event to the outer one.
- Anchor: `anchor` selector inside the host when given, else first element child, skipping nested tooltip hosts. `aria-describedby` goes on the focused element when shown by focus, else on the anchor; removed on hide.
- One at a time: module-level "close the open one", cleared on destroy.
- Top layer: set `popover="manual"` and call `showPopover()` only if the method exists (jsdom would otherwise hide the tip). Reset the UA popover styles (inset, margin, overflow, colours) and set line-height, text-align, white-space, letter-spacing, text-transform explicitly, since the tip still inherits from its DOM parent.
- Placement: measure after showing; viewport is `documentElement.clientWidth/Height`; gap is the tip's CSS margin (`space-2`) read as computed px, no px literal. `right` flips to the left.
- Recompute on text change, window resize and any scroll (capture listener) while open.
- Widths: `text` 18 rem, `content` 21 rem. No z-index.
- `.seg > * + *` border no longer works on a box-less host: put the divider on the button inside each following host.

## Handles and tag (WP2)

- The track used for dragging is now the host's parent, not `parentElement`. Test it.
- Marker: `side="top"` when (trigger-level and flipped) or (Y ground and flipped) or X ground; else bottom. `align="end"` when trigger-level, or (trigger position or X ground) and flipped; else start. Hint is `disabled ? disabledReason : undefined`. Delete `.reason` markup and CSS, `reasonId`, `focused`, `showReason`.
- Cursor: axis x: `side="right"`; axis y: `side="bottom" align="center"`.
- CalibrationTag: one `Tooltip` for all states, `side="top" align="end"`; unavailable: `text={tag.reason}`, `aria-disabled` only (adjust the `:disabled` hover selector); else `content`. Delete timers, `delay` prop if only tests pass it (pass-through otherwise), host and tip CSS. Content layout CSS stays, scoped to its own wrapper.

## Title hints (WP3)

Follow the table in design-spec.md. `describe` on the three status items and the `Time/div` label; not on the Math chip (its hint is its visible text). Type control: `text={pulse ? trigger.accuracyNote : undefined}` around the `Segmented`. Readout line: delete the attribute. Math chip keeps its ellipsis.

## Guard (WP4)

`no-restricted-syntax` selectors for `src/ui` and `src/pages` (keep the raw-colour selectors in the same list; `src/pages/gallery/**` keeps only those; `src/ui/tooltip/**` may use `role`):

```
SvelteElement[kind='html'] > SvelteStartTag > SvelteAttribute[key.name='title']
SvelteElement[kind='html'] > SvelteStartTag > SvelteShorthandAttribute[key.name='title']
SvelteAttribute[key.name='role'] > SvelteLiteral[value='tooltip']
```

Checked against the current eslint: component props named `title` (`DockGroup`, `Section`) are not matched. Add one failing fixture each and one passing (component prop).

## Done criterion for dead code

No hits (tests aside) for: `tooltip-edge`, `runsPastRightEdge`, `.reason` / `reasonId` in `marker`, `hideOnEscape` outside `ui/tooltip`, `role="tooltip"` outside `ui/tooltip`, `title=` on HTML elements outside the gallery.

## Test strategy

Unit (Vitest):
- Given room below, when placed, then below with the gap; given none, then above; given neither, then the larger side, inside the window; same for `right`/left, `top`, and each alignment at both edges.
- Given tooltip A open, when B opens, then only B shows.
- Given nested hints, when focus or pointer is on the inner one, then only it shows; given the inner has no hint, then the outer shows.
- Given a hint that appears or disappears, when the control is focused, then it stays the same node and keeps focus.
- Given no text and no content, when hovered or focused, then nothing shows.
- Given a disabled marker or cursor, when hovered or focused, then the reason shows; `Esc` closes it.
- Given a draggable marker or cursor, when dragged, then positions follow the track as before.

E2E (`e2e/tooltip.spec.ts`, Chromium and WebKit):
- Given 1024x720 and 1920x1080, when every `[data-tooltip]` control in the Yt, XY and FFT views is hovered, then exactly one tooltip shows, fully inside the window, and no scrollbar appears.
- Given the Math row at 1024x720, when hovered, then the tooltip is above the control.
- Given the same views, when the DOM is queried, then no element has a `title` attribute.
- Given a menu or the calibration dialog, when a hint inside opens, then it is on top (`elementFromPoint` is not usable with `pointer-events: none`: assert `:popover-open` and take a screenshot).

## QA notes
- Compare screenshots before and after at 1024x720 and 1920x1080 (dock rows, toolbar, status bar, scale strip): nothing may move.
- Keyboard: Tab through the window; `Esc` in the calibration dialog behaves as before.
- Check the real WebKitGTK app under Xvfb with the simulator (environment.md safety rules).

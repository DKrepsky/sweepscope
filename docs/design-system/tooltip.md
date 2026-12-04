# Tooltip

The one component that draws tooltips in the frontend: no system tooltips (`title` hints) and no other tooltip implementation (#66). The rest of the design system is in `../design.md`.

## Purpose
A hint about the element it wraps: unit, range, key, why it is disabled, or a short rich summary. Knows nothing about the application.

## Props and snippets

| Name | Type | Meaning |
|---|---|---|
| `text` | `string`, optional | Plain hint; give `text` or `content` |
| `content` | snippet, optional | Rich, non-interactive hint (for example heading and rows) |
| `side` | `'bottom'` (default), `'top'`, `'right'` | Preferred side; flips to the opposite side if it does not fit |
| `align` | `'start'` (default), `'end'`, `'center'` | Which edges (or centres) align for `bottom` and `top`; `right` is vertically centred on the element |
| `describe` | `boolean`, optional | The wrapped element is not focusable: the text is also rendered visually hidden for screen readers |
| `anchor` | `string`, optional | CSS selector inside the wrapped element of the element the tip is placed against; default is the first element child. Used by the cursor to place the tip against its 1 px line |
| `children` | snippet | The wrapped element; wrapping changes neither its size nor position, also for absolutely positioned handles and lines |

## Placement
The boundary is the window, not the panel, dock, sidebar or dialog around the control. A tooltip is never clipped and never adds a scrollbar. It draws above menus and dialogs.

- Side: `side`, by default below the control (`space-2` gap); if it does not fit there, the opposite side with the same gap. If neither fits, the side with more room, kept inside the window.
- Alignment (above or below): per `align`, by default from the control's left edge; if it would pass a window edge, from the other edge (#64); in every case kept inside the window.
- Recomputed when the text, the window size or a scroll position changes while open; it stays with its control.
- Graph handles pass their preferred side and alignment (design.md 3.2, #62). Cursor lines: vertical line `right`, horizontal line `bottom`, at the middle of the line.

## Look
`color-bg-raised`, border `color-border-strong`, `radius-sm`, `shadow-popover`, `color-text-primary`, `font-size-xs`, padding `space-3` / `space-4`, wraps; max width 18 rem for `text`; `content` is a fixed 21 rem wide (at most 90vw). Inside `content`, secondary lines use `color-text-secondary` and the content brings its own layout.

## States
Hidden; shown after 500 ms on hover, at once on keyboard focus or when its hint appears under focus; hidden on leave, blur or `Esc`, and when its hint is removed. Takes no pointer events and no focus.

## One at a time
Only one tooltip is visible. For nested hints the innermost element under the pointer or focus wins. A new tooltip closes the previous one.

## Accessibility
`role="tooltip"`; describes the focused control through `aria-describedby`. Hints on non-focusable elements stay available to screen readers.

## Acceptance criteria
- Given no room below, when it opens, then it is above the control and inside the window.
- Given room below, when it opens, then it is below.
- Given a control in a scrolling or clipping panel, when it opens, then it is whole and no scrollbar appears.
- Given one tooltip is open, when another opens, then only the new one shows.
- Given keyboard focus, then it shows at once and `Esc` closes it.

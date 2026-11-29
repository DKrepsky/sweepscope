# AxisLabels

Added by #52 (spec `../specs/52-show-the-fft-axis-labels-outside-the-graph/design-spec.md`). The rest of the design system is in `../design.md`.

## Purpose
Tick texts of one graph axis, outside the graph frame, each aligned with its position. Knows nothing about frequency, level or views: it places the texts it is given. Used inside the `Graph` snippets `gutterLeft` and `gutterBottom`.

## Props

| Prop | Type | Meaning |
|---|---|---|
| `edge` | `'left' \| 'bottom'` | Side of the graph the labels sit on |
| `labels` | `{ at: number; text: string }[]` | `at` 0 to 1, from the left (`bottom`) or from the bottom (`left`); `text` already formatted, unit included |

No slots, no callbacks.

## Placement

| `edge` | Anchor | Distance to the frame |
|---|---|---|
| `left` | Right-aligned; vertical centre on `at`, the first and last label included | `space-4` |
| `bottom` | Horizontal centre on `at`; `at` = 0 starts at the left frame line, `at` = 1 ends at the right frame line | `space-1` |

One line per label, never wrapped, truncated or thinned. The component does not resize the gutter or the graph: the host reserves the room.

## Look
`font-mono`, tabular figures, `font-size-xs`, `line-height-tight`, `color-text-muted`, no background or border.

## States
Normal only. An empty `labels` list draws nothing. Not dimmed when the trace is frozen (like the graticule).

## Accessibility
`aria-hidden="true"`: the host states range, scale and unit in readable text (FFT: Horizontal readout and screen summary). No focus, `pointer-events: none`. Contrast of `color-text-muted` on `color-bg-scope`: measured in the spec.

## Token

| Token | Value (dark, the only theme) | Purpose |
|---|---|---|
| `size-gutter-axis` | 4 rem (64 px) | Room beside a graph that has axis labels |

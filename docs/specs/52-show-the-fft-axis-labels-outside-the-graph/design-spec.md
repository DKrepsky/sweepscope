# Design spec: FFT axis labels outside the graph (#52)

Status: approved (G2). Replaces the label placement of the M3 spec, section 3. Wireframe: `prototypes/fft-axis-labels.html`.

## Goal and user journey

A user reads a spectrum on a 6254BC and needs levels and frequencies also where the trace covers the graph edges (DC and low-frequency energy on the left, noise floor at the bottom). They switch to `FFT`, read the scales beside the frame, change time base, `Scale` or window size, and the labels follow. Nothing new to operate.

## Workflow and states

| State | Axis labels |
|---|---|
| Live, stopped | Outside the frame, current values |
| Disconnected, offline | Last values at full opacity (only the spectrum dims, as today) |
| No spectrum (`No spectrum` note) | The gutter room stays; the labels are whatever the backend sends, as today. Nothing moves |
| Roll mode | FFT is disabled; unchanged |
| Switch to Yt, XY, roll | FFT labels removed, padding back to today's values |

There is no loading or error state of their own, and no unverified-hardware marking (removed in M4).

## Layout and interaction

Applies to the scope stage in FFT view only.

| Stage padding | Yt, XY, roll (unchanged) | FFT |
|---|---|---|
| Top | 1.25 rem | 1.25 rem |
| Bottom | 1 rem | 1 rem |
| Left, right | 2 rem | `size-gutter-axis` (4 rem) |

- **Does the graph shrink?** Not when the screen is limited by height, which includes the 1024x720 window: at 100 % the stage is 1024 x 492 px and the screen stays 570 x 456, in the same place as Yt. When limited by width (tall windows) it is up to 4 rem (64 px) narrower than in Yt, and 3.2 rem lower at 10:8. The right padding matches the left so the graph stays centred and does not jump sideways on a view change.
- The 32 x 25.6 rem screen minimum, tiers, content floor and window minimum are unchanged. FFT needs a stage 40 rem wide at the screen minimum; the narrowest stage at the floor is 64 rem. The collapse rules are driven by height here and do not change.
- **Level labels:** left gutter, right-aligned, `space-4` (8 px) from the frame, centred on each horizontal grid line (9 labels, top and bottom lines included). The 8 px keeps them clear of the peak marker triangle at bin 0, which reaches 8 px outside the frame.
- **Frequency labels:** below the frame, `space-1` from it, on every second vertical grid line (6 labels). Centred on the line, except the first, which starts at the left frame line, and the last, which ends at the right one. This keeps `0.00 Hz` clear of the bottom level label.
- Nothing else moves: the `FFT ...` screen tag, peak marker and value tag stay inside the graph. The graticule has no text inside it apart from these.
- Labels are not interactive. A click in a gutter places no marker.
- Room is fixed: a change of label text (scale, span) never resizes or moves the graph.
- Resize, text scale, OS scale: the labels are placed as fractions of the screen box, so they stay on their lines (within 1 device pixel).
- The W3 measurements drawer, when open, still overlays the right side of the screen, last frequency label included, as it overlays the graph today.

### Label texts and units

Values, units, tick spacing and formatting come from the backend and do not change.

| Axis | Unit appears | Examples | Longest |
|---|---|---|---|
| Level, dBV | On the top label only | `+10 dBV`, `0`, `−10` ... `−70` | `+10 dBV`, 7 characters |
| Level, Linear | On every label, with prefix | `1.00 V`, `87.5 mV`, `12.5 µV`, `0.00 V` | 7 characters |
| Frequency | On every label, with prefix | `0.00 Hz`, `5.00 kHz`, `12.5 MHz` | 8 characters (`12.5 MHz`) |

Fit at 100 % (11 px mono, about 6.6 px per character):

- Level: 46.4 px text + 8 px gap = 54.4 px in a 64 px gutter.
- Frequency, height: 2 px + 12.7 px = 14.7 px in the 16 px bottom padding.
- Frequency, width: labels are at least 102 px apart at the screen minimum; the longest is 53 px.
- Level, height: lines are at least 51 px apart; a label is 12.7 px. The top label reaches 6.4 px into the 20 px top padding.

All sizes are rem, so the same ratios hold at every text and OS scale.

### PNG screenshot

A screenshot taken in FFT view draws the same labels outside the frame. Today the PNG has no axis labels at all, so this is added, not moved.

| PNG (CSS px, times device ratio) | Yt (unchanged) | FFT |
|---|---|---|
| Picture width | 928 | 992 |
| Graph | 880 x 704 at x = 24 | 880 x 704 at x = 88 (24 + 64 gutter) |
| Gap below graph | 16 | 24 (holds the frequency labels) |
| Header, measurement table, footnotes | x = 24, width 880 | unchanged |

Same texts, alignment, gaps and colour as on screen, at 11 px whatever the in-app text scale (as the rest of the PNG). Picture height grows by 8 px. The FFT tag and peak marker are not added by this story.

## Design system impact

- Token added: `size-gutter-axis` = 4 rem (dark theme, the only one).
- Component added: `AxisLabels` (`docs/design-system/axis-labels.md`), used twice in the existing `Graph` snippets `gutterLeft` and `gutterBottom`. Those gutters are empty in FFT today. XY keeps its X ground marker in `gutterBottom`.
- Component changed: `Graph` no longer draws tick labels inside the frame (`ticksX`, `ticksY` have no other use in the app; the gallery example moves to `AxisLabels`).
- Tokens used: `font-mono`, `font-size-xs` (was `font-size-2xs` inside the frame), `line-height-tight`, `color-text-muted`, `color-bg-scope`, `space-1`, `space-4`.

## Content

No new labels, messages or tooltips. The inside-frame label backgrounds disappear.

## Accessibility

- `color-text-muted` on `color-bg-scope`: 6.34:1 (measured). Text grows from 10 to 11 px.
- No new focus stops. Axis labels are `aria-hidden`; span, bin spacing and scale per division stay readable in the Horizontal readout, and the screen summary is unchanged.
- No information by colour; labels scale with the text scale.

## Acceptance mapping

| Criterion | Satisfied by |
|---|---|
| dBV: level labels left, aligned, unit visible | Level labels rule; `+10 dBV` top label |
| Linear: left, aligned, unit with prefix | Level labels rule; unit on every label |
| Frequency labels below, aligned, unit, 0 to the right edge | Frequency labels rule |
| No trace covers a label; none inside the frame | Labels are outside the screen box; `Graph` stops drawing them inside |
| 1024x720, 100 % to 200 %: no clipping or overlap | Fit figures; edge anchoring; 8 px marker clearance; rem sizing |
| Update and stay aligned on resize or setting change | Fractional placement; texts from the backend state |
| PNG contains labels outside, none clipped | PNG screenshot table |
| Yt or XY: no FFT labels, looks as before | Padding and labels apply to FFT only |

## Open questions and decisions

For the human (G2):

1. Graph position: equal 64 px side padding in FFT, so the graph is identical to Yt at height-limited sizes and up to 64 px narrower only in tall windows (recommended). Alternative: widen the left side only; less width lost, but the graph jumps 16 px sideways between views.
2. End frequency labels flush with the frame edges instead of centred on the corner lines (recommended; centred ones collide with the bottom level label).
3. Label size 11 px instead of today's 10 px (recommended).
4. PNG in FFT view is 64 px wider and 8 px taller, with the graph kept at 880 x 704 (recommended over shrinking the graph).

For engineering: how screen and PNG share the tick data and drawing is their choice.

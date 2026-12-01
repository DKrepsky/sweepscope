# Design spec: Graph handles are cut off at the edges of the display (#62)

G2: part A (top handle) approved, with the corrections in "Corrections to part A". Parts B, C and D are awaiting approval. (The folder keeps the slug of the first issue title, like the branch.)

## Goal and user journey
A bench user reads or drags a handle at the edge of the graph: trigger position (top, Yt), trigger level (right, Yt) or X-axis ground (bottom, XY). Handle and value label must be whole at every position, without covering the graticule.

## Confirmed causes
Measured in Chromium (simulated backend). The stage hides overflow and its padding is smaller than what the handles need.

| Handle | Gutter today | Cut |
|---|---|---|
| Trigger position (top) | 20 px, handle box 32 px | 12 px of the label, 4 px of the shape (text 150 %: 18 px); at 100 % position and width-limited, the label runs 42 px past the side |
| Trigger level (right) | 32 px, handle plus longest label 128 px | up to 96 px when width limits the screen |
| X-axis ground (bottom, XY) | 16 px, shape ends 24 px below the screen | lower 8 px of the shape at 1024x720 |

Handles and labels keep their size, shape, colour and text. No new controls, states, gestures or messages.

## A. Top handle (approved)
- Top gutter: `size-gutter-marker` (2 rem, was 1.25 rem).
- Label vertically centred on the handle; right of it for shown position 0 to 50 %, left of it above 50 %. It switches live during drag and nudge. Same 8 px gap on both sides.
- Disabled-reason tooltip aligns to the same side (left edges up to 50 %, right edges above).

## B. Trigger level label (right)
- Right gutter: new `size-gutter-level` (8.5 rem), in Yt and XY, so the graticule does not resize between them. FFT keeps 4 rem on both sides.
- The screen stays **centred in the whole stage**; it moves left only as far as needed to keep 8.5 rem free on the right. At 1024x720 it does not move.
- Label stays right of the handle, centred on it, at all levels. Longest text: 13 characters, for example `T4 ↘ −12.3 mV` (96 px at text 100 %).
- Disabled-reason tooltip opens leftwards: its right edge on the handle box's right edge.
- Top and bottom limits need no extra rule: the box reaches 16 px above and below the screen, inside gutters A (32 px) and C (24 px).
- **Cost:** none where height limits the screen. Where width limits it, up to 6.5 rem (104 px) of width: at 1440x1400, 1032 x 825 becomes 928 x 742.

## C. X-axis ground marker (bottom, XY)
- Bottom gutter: new `size-gutter-marker-bottom` (1.5 rem, was 1 rem), in every view.
- This marker's hit margin above and below becomes 4 px (`space-2`, was 8 px): box 32 x 24 px, which meets the 24 px minimum target. Shape stays 16 px and sits 4 px below the screen.
- Disabled-reason tooltip opens upwards, over the graticule.
- Left limit, centre and right limit fit the 2 rem side gutters.
- **Cost:** 8 px of height and 10 px of width where height limits the screen.

## D. Consequence: height tiers move up 1.25 rem
A and C add 1.25 rem to the height the stage needs at the minimum screen. Without recalibration, windows just above a threshold scroll by 12 to 15 px with the Pulse trigger layout (measured).

| Tier from (rem) | wide h1 | wide h2 | narrow h1 | narrow h2 | narrow h3 | floor |
|---|---|---|---|---|---|---|
| Today | 50 | 48.75 | 62.5 | 60 | 52.75 | 45 |
| New | 51.25 | 50 | 63.75 | 61.25 | 54 | 45 |

- Effect: a window within 20 px (text 100 %) above an old threshold now gets the next more compact tier.
- Window minimum 1024 x 720 and screen minimum 32 x 25.6 rem do not change. The default tab still fits at 720.
- Known limit of layout-calibration.md (the Trigger tab scrolls at 720 px, h4) grows by 20 px: about 42 px (edge) and 103 px (Pulse), calculated.
- The developer verifies the new values with `e2e/tiers.spec.ts` and records them in layout-calibration.md. The minimum stage height in `MainWindow.svelte` is hard-coded as screen minimum plus 2.25 rem; it must become plus 3.5 rem (the two vertical gutters).

## Corrections to part A
The first version said height tiers do not change and were checked at every threshold. Both were wrong: I used the old thresholds from design.md 3.2 and only the edge trigger layout. Part A alone needs recalibration too (see D), and the `MainWindow.svelte` value above.

## Graph size at 1024x720, text 100 % (height-limited; minimum 512 x 410)
| Today | A | A, B, C |
|---|---|---|
| 571 x 457 | 556 x 445 | 546 x 437 |

## States (all handles)
| State | Placement |
|---|---|
| Normal, hover, keyboard focus (2 px ring), dragging (60 %, dashed outline), waiting (`...`) | handle, label and ring inside the gutter |
| Disabled (roll, offline, disconnected) | reason tooltip on focus, opening inward over the graticule |
| View without the handle | gutter stays; no resize between Yt and XY |

The PNG screenshot draws its own lines and labels and does not change.

## Design system impact
- Tokens added, in `docs/design-prototype/tokens.css` and `frontend/src/design-system/tokens.css` (developer adds both together):
  - `--ss-size-gutter-marker: 2rem` (room for a marker handle)
  - `--ss-size-gutter-marker-bottom: 1.5rem` (room below a graph for an axis marker)
  - `--ss-size-gutter-level: 8.5rem` (room beside a graph for a handle with a value label)
- No component, prop or slot added. `ui/marker`: label side (trigger position), tooltip direction and the X-axis hit margin follow from `kind`, `axis` and position. `ui/graph`: gutter boxes use the same tokens.
- `docs/design.md` 3.2 (height table, which was also behind the M3 recalibration), 3.3 and 5.7 updated.

## Accessibility
Roles, names, value texts, focus order, keys and colours are unchanged. All sizes are rem. The X-axis marker target stays at least 24 x 24 px.

## Acceptance mapping
e2e layout measurement for each: shape and label, grown by the 2 px ring, lie inside the stage and outside the screen.

| Criterion | Part |
|---|---|
| Top handle at 1024x720; height-limited larger window | A |
| Position 0, 50, 100 %; drag, focus, waiting | A |
| Level label, longest text, width-limited | B |
| Level at top or bottom limit, dragged or focused | B with gutters of A and C |
| XY 1024x720, X ground left, centre, right | C |
| Outside graticule, whole graticule visible, not below minimum | A to D |
| Text 100 % and 150 % | rem tokens; D |

## Verification done
Temporary CSS in the running app. Level (0, 50, 100 %, longest text) and X ground (left, centre, right) stayed inside the stage at 1024x720, 1024x1200 and 1440x1400 (100 %), 1536x1080 and 1536x1900 (150 %), and 2048x2400 (200 %). The shift-left rule of B was only shown where it does not need to shift. Not measured: WebKit, other platforms' fonts (B has about 6 px to spare), the new tier values, a visible banner.

## For engineering
- Is 13 characters the true longest trigger level text? A float residue near 0 V might format longer; the design assumes it cannot.

## Open questions and decisions (G2, new parts)
1. **Right gutter (B).** Recommended: 8.5 rem on the right, screen centred and shifted only when needed. Alternatives: 8.5 rem on both sides (always centred, costs twice the width: 824 x 659 at 1440x1400); fixed unequal padding (simpler, but the graph sits about 52 px left of centre in normal windows).
2. **Bottom gutter (C).** Cost against today plus A (556 x 445 at 1024x720):

| Option | Gutter | Gap to screen | Click target | Graph at 1024x720 |
|---|---|---|---|---|
| **1.5 rem (recommended)** | 24 px | 4 px | 24 px | 546 x 437 |
| 2 rem, like the other handles | 32 px | 8 px | 32 px | 536 x 429 |
| 1.25 rem | 20 px | 2 px | 20 px, below the 24 px rule | 551 x 441 |
| 2 rem in XY only | 16 px elsewhere (Yt) | 8 px | 32 px | Yt 556 x 445, XY 536 x 429; graph jumps on view change |

3. **Height tiers (D).** Recommended: move them up 1.25 rem. Alternative: keep them and accept up to 15 px of scrolling just above a threshold with the Pulse trigger.

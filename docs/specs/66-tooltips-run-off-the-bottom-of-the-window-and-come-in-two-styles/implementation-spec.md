# Implementation spec: tooltips stay in the window and come in one style (#66)

Status: approved by the human (G3) on 2026-12-03, relayed by the product-manager
Links: story #66, [design spec](design-spec.md), [tooltip.md](../../design-system/tooltip.md), [ADR 0025](../../adr/0025-one-tooltip-component.md), [work plan](work-plan.md)

## Scope
Frontend only: no backend, contract or app-layer change. In: the design spec, an automated guard against `title` hints, and removal of everything the change leaves unused. Out: rewording or adding texts (#36).

## Design of the change
- `ui/Tooltip` becomes the only tooltip: it owns timing, placement, one-at-a-time, `Esc` and the description for assistive technology. Everything stays local UI state; the only shared state is "which tooltip is open", inside the component module.
- Consumers always wrap and pass an optional hint. Today's duplicated "wrap only if there is a hint" branches go away.
- `Marker`, `Cursor`, `CalibrationTag` lose their own tooltip code; every `title` hint moves to `Tooltip`.

## Modules and interfaces

| Module | Responsibility |
|---|---|
| `ui/tooltip` | Component and a pure placement function (replaces `tooltip-edge`) |
| `ui/segmented` | Per-option `tooltip`; a disabled option's reason wins |
| `ui/button` | Prop `title` renamed to `tooltip`, so no tooltip prop looks like the system attribute |
| `ui/marker`, `ui/cursor` | Wrap their own handle; drag geometry unchanged |
| `ui/connection-item` | Prop `title` removed |
| `pages/main-window` | Pass hints to `Tooltip`; readout placeholder hint removed |
| `eslint.config.js` | Rejects `title` on HTML elements and `role="tooltip"` outside `ui/tooltip` |

Interface (details in the work plan): `Tooltip { text?, content?, side?, align?, delay?, describe?, anchor?, children }`.

## Critical decisions
1. **Top layer** (Popover API) so no panel, handle, menu or dialog can clip or cover a tooltip (ADR 0025).
2. **The wrapper has no box of its own**, so wrapping cannot move or resize anything (ADR 0025).
3. **The guard is a lint rule** in the existing setup: no new dependency, runs in `npm run check` and CI. An e2e check also finds any `title` left in the rendered window.
4. Two small additions to the approved design, no visible change beyond what it already describes: `align: 'center'` (needed for "middle of the cursor line") `describe` (keeps non-focusable hints readable by screen readers) and `anchor` (the cursor tip sits right of / below its 1 px line, not its 1 rem hit box). The Designer is informed.

## Risks and hardware limits
- No hardware involvement.
- Removing the wrapper box can shift controls that are wrapped today (buttons and badges in grid rows may stretch). Mitigation: layout e2e plus before/after screenshots at 1024x720 and 1920x1080; no visible change is accepted.
- Unit tests (jsdom) cannot prove placement or the top layer; Chromium and WebKit e2e do. The installed WebKitGTK app gets one manual check by QA.

## Dependencies
None.

## Rollout and migration
One change; no stored data.

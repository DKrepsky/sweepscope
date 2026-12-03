# ADR 0025: One tooltip component, drawn in the browser top layer; no `title` hints

Status: Accepted
Date: 2026-12-03
Issue: #66

## Context
Hints were drawn four ways (`ui/Tooltip`, `Marker`, `CalibrationTag`, the system `title`). Panels, transformed handles and the modal dialog can clip or cover an absolutely positioned tip. The human requires one component.

## Decision
1. `ui/Tooltip` is the only tooltip implementation. Its tip is a `popover="manual"` element (top layer), placed in window coordinates by a pure function. No z-index, no portal, no positioning library.
2. Its host is always present and is `display: contents`: wrapping never changes layout, and a hint appearing or disappearing never remounts the control. A component that reads its DOM parent must step over the host.
3. No `title` attribute on HTML elements and no `role="tooltip"` outside `ui/tooltip`, enforced by ESLint (`no-restricted-syntax`; the gallery may use `title`).

## Alternatives considered
`position: fixed` without the top layer (still trapped by transformed or contained ancestors and stacking contexts); CSS anchor positioning (not in the supported WebKitGTK); a floating-UI library (new dependency for one placement rule); an attachment instead of a wrapper (every wrapped component would have to forward it).

## Consequences
Needs the Popover API: WebKitGTK 2.42 or newer (Ubuntu 24.04, our minimum, ships newer). jsdom has none, so unit tests run the tip without it and placement in the window is proven in e2e.

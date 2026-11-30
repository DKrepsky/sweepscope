# Implementation spec: Remove the Video trigger option and its Exp badge (#55)

Status: approved (G3)
Links: story #55 (G1 approved), no design step (human decision), no ADR

## Scope

In:
- The Trigger group offers Edge and Pulse only; the Video option, its tooltip and the `Exp` badge are removed.
- The `experimental` Badge kind is removed.
- Gallery, unit tests and e2e tests follow.
- Docs: `docs/prd.md` (change approved), `docs/accuracy.md`, `docs/design.md`, `docs/design-prototype/`.

Out: the driver library and its protocol document, the PRD competitor comparison, past files under `docs/specs/`.

## Design of the change

Frontend and docs only. No backend, IPC, contract, state or token change (the backend has no video trigger kind), and no deviation from `docs/architecture.md`.

## Modules and interfaces

| Module | Change |
|---|---|
| `pages/main-window/TriggerGroup` | Two type options; the badge and its import go. The Type row is label plus selector |
| `app/main-window/types` | `TriggerModel.type: 'edge' \| 'pulse'` |
| `ui/badge` | `BadgeProps.kind: 'warning' \| 'software' \| 'offline' \| 'error'`; the `.exp` style goes |
| `ui/segmented`, `ui/menu` | No product change; only test fixtures that say Video or `Exp` |
| `pages/gallery` | No video option, no experimental badge, no `Exp` menu badge |

Switching between Edge and Pulse is unchanged.

## Critical decisions

1. **Disabled-option coverage is kept.** Several tests use Video to prove that a disabled Segmented item shows its reason (design.md AC-I13). In the app they move to a trigger source whose channel is off. The gallery keeps a disabled item in a neutral example that suggests no feature.
2. **The gallery menu item with the text badge `Exp` changes to `SW`.** It is not the Badge component, but it reads as an experimental badge (AC4).
3. **PRD TRG-3 stays as a row** so the ID is not reused: "Video trigger. Not planned (#55)", priority `-`. The 5.2 mitigation becomes "Video trigger not offered"; the limitation text stays because it is a hardware fact.
4. **`docs/design-prototype/main-window.png` is re-rendered**: it shows the Video option and the badge.

## Risks and hardware limits

- No hardware behaviour changes; no hardware check needed. Video trigger stays unverified in the driver (`docs/protocol.md` 8.5).
- Re-rendering the PNG may pick up other differences between the old image and today's `index.html`. The developer reports any.

## Dependencies

None.

## Rollout and migration

None. No saved setting or setup file can hold a video trigger, because the option was never selectable.

One work package for `developer-1`; details in `work-plan.md`.

## Addendum (G4 extension)

Record only. By human decision the extension was implemented from the issue, without a new implementation spec. Changes:

- Horizontal group, Yt: the `SW` badge next to `Interp` and the `Fs … Ts … frame mode` readline are removed (`95413e2`). The screen corner `SW` badge, the sin(x)/x tooltip, the status bar, the Math and FFT window `SW` badges and the XY and FFT readlines are unchanged. The dead `rateNote` code and the unused `facts` argument of `selectHorizontal` are removed.
- Screenshot header (Yt): the time line reads `Time <value> <unit>  Fs <value> <unit>`, with no Ts and no "frame mode"; an unknown rate shows the status bar's dash (`93c9766`).
- QA added e2e tests and a report for these changes: `33824a6`, `b10f391`.

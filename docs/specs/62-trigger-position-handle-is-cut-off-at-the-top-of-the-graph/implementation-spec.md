# Implementation spec: Graph handles are cut off at the edges of the display (#62)

Status: draft, awaiting G3
Links: issue #62, `design-spec.md` (parts A to D, approved), `work-plan.md`. No ADR: layout and one rounding fix, no rule is bent.

## Scope
In: design parts A to D, plus two small additions (Critical decisions 2 and 3).
Out: drag `pending` wiring, #58, the PNG screenshot (draws its own picture).

## Design of the change
Frontend layout only, apart from one backend rounding. No new messages, types, state or dependencies.

| Module | Change |
|---|---|
| `design-system/tokens.css`, `design-prototype/tokens.css` | three gutter size tokens |
| `ui/graph` | gutter boxes use the tokens |
| `ui/marker` | label side and tooltip direction from the shown position; smaller X-axis hit margin |
| `pages/main-window` (`ScopeStage`, `MainWindow`) | asymmetric gutters, screen centred and shifted only when needed; minimum stage height |
| `app/layout` | height tiers up 1.25 rem |
| `features/acquisition` (domain) | trigger level rounded so it cannot hold a float residue |

## Critical decisions
1. **Gutter sizes stay in CSS only.** The stage grid centres the screen and shifts it; an invisible element inset by the gutters is measured to size it. `fitScreen` is unchanged and no rem constants are copied into TypeScript.
2. **Level text can be longer than the design assumed.** Three level steps up and three down leave about 5.6e-17 divisions, shown as `T1 ↗ 0.0000555 pV` (17 characters, design: 13), also in the sidebar Level field. Fix in the domain: round the level to 1e-6 div when it is set.
3. **One tooltip rule for all handles: the disabled reason opens towards the screen centre.** The design covers the top and right handles. Left ground handles already open outwards (clipped), the X ground tooltip would be clipped at its limits, and level and ground tooltips are clipped at the bottom limit.

## Risks
- WebKit and other platform fonts are unmeasured; the longest level label has about 6 px to spare.
- The new tier values are calculated (old value plus 1.25 rem). The developer verifies them with the tier tests.
- Graph size and tier changes are the costs already approved in the design. No hardware or driver behaviour is touched.

## Dependencies
None.

## Rollout and migration
None. A saved level with a residue is cleaned by the next level change.

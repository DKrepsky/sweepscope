# Implementation spec: Remove the Text size setting: single text size (#64)

Status: approved by the human on 2026-12-03 (G3), with one change, included below: remove everything this change leaves
unused (former decision 2, keeping the root font parameter, is reversed).
Links: story #64, [design spec](design-spec.md), [ADR 0005](../../adr/0005-layout-tiers-and-screen-sizing-in-code.md) (amended), [work plan](work-plan.md)

## Scope
A removal: the setting and everything that has no purpose without it. Production changes are frontend only; the backend
changes two test fixtures. No IPC, contract, token or dependency change. Not a repo-wide cleanup. One work package.

## Design of the change

| Part | Change |
|---|---|
| `app/text-scale` | Deleted (store, save, warning text, tests) |
| `main.ts` | No load before mounting, no root font size set from JavaScript |
| `design-system/base.css` | The `html { font-size: 100% }` rule goes: it only restated the default the script overrode |
| `app/layout` | `layoutTierFor(widthPx, heightPx)`, `LayoutTier { width, height }`, tier store fed by the viewport only. The screen minimum conversion goes |
| `ui/graph/fit-screen.ts` | `fitScreen(stage)` with one constant `SCREEN_MINIMUM_PX` (512 x 410), the only place the minimum lives |
| `pages/main-window` | Settings button, popover, pinned zone, `AnchoredPopover.svelte`, and the `textScale`, `ontextscale` and `rootFontPx` props go |
| Icons, `app/notifications` | `settings` icon and the now unimported `Notifications` type re-export go |
| Tests | Text scale cases move to the equivalent smaller window at 100 %; duplicates and unused helpers are deleted |

State: the text scale presentation state and the root font size in the layout tier disappear. Nothing replaces them.

Still used, so they stay: `app/ui-state`, the `settings` backend and its two commands (pinned measurements), `Button`,
`Segmented` and `Panel` with all their options, and every design token.

## Critical decisions

1. **The stored `app.text-scale` entry is neither read nor deleted.** It stays in `settings.json`, unused; no code. A later
   text size setting must raise the entry version or use a new namespace if old values must not return.
2. **No root font parameter remains** (human decision at G3). Layout thresholds stay in rem, the unit of design 3.2, and
   are converted with one constant (16 px). The screen minimum is a px constant in `ui/graph`; the height stays 410 px,
   what the window shows today.
3. **Tiers stay computed in TypeScript** (ADR 0005): the drawer and keyboard behaviour and the graph sizing need them in
   code. No new ADR.

## Risks

- Test coverage could shrink silently: popover and text scale tests also carried generic checks (warning Toast timing, CSP
  with runtime styles, one-line Segmented options, small rem layouts). The work plan repoints each one.
- Removing the parameter touches layout and sizing code. Observable sizes must not change; the existing 100 % tests are
  the check.
- Start-up mounts without waiting for one IPC round trip. The viewport is read synchronously, so no tier flash is expected.
- Hardware: none.

## Dependencies
None.

## Rollout and migration
No migration, no notice. A user with 125, 150 or 200 % saved sees 100 % at the next start (accepted in the story).

## Documents
Updated with this spec: `docs/architecture.md` (4.5 table, 5.2, Q-E12), ADR 0005, `docs/prd.md` 8.4. `docs/design.md` and the
prototype were updated by the Designer.

## Design spec correction
"Screenshot is the last toolbar item / tab stop" holds for W1 and W2 only. At W3 and below the existing `Measurements
drawer` button follows it and stays there. The behaviour does not change; only the wording was too broad.

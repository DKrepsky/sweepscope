# Work plan: #55

## Work package

| WP | Owner | Branch | Depends on | Done when |
|---|---|---|---|---|
| WP1 | developer-1 | `feat/55-remove-the-video-trigger-option-and-its-exp-badge` (directly) | G3 | Changes below made, searches clean, full gate and e2e pass |

## Code (`frontend/src/`)

| File | Change |
|---|---|
| `pages/main-window/TriggerGroup.svelte` | Remove the `video` entry from `types`, the `Badge` element and its import. `onchange` and the accuracy-note `title` stay |
| `app/main-window/types.ts` | `TriggerModel.type: 'edge' \| 'pulse'` |
| `ui/badge/Badge.svelte` | Remove `experimental` from the union and `modifiers`, and the `.exp` rule |
| `pages/gallery/ControlSections.svelte` | Replace the "Trigger type" Segmented, its `triggerType` state and the badge with a neutral example: `ariaLabel="Disabled item example"`, options `A`, `B`, `C` with `C` disabled, reason `Not available (illustrative)`. Keep the `Badge` import only if still used |
| `pages/gallery/IndicatorSections.svelte` | Remove the experimental badge |
| `pages/gallery/mock-data.ts` | Menu item `badge: 'Exp'` becomes `'SW'` |

## Tests

| File | Change |
|---|---|
| `src/pages/main-window/TriggerGroup.test.ts` | Replace the two Video and `Exp` tests (see below) |
| `src/ui/badge/Badge.test.ts` | Drop `experimental` from `kinds` |
| `src/ui/segmented/Segmented.test.ts` | Third option becomes `{ id: 'single', label: 'Single', disabled: true, disabledReason: 'Not available' }`; same assertions |
| `src/ui/menu/Menu.test.ts` | Badge fixture text `Exp` becomes `SW` |
| `e2e/main-window.spec.ts` | Delete the "Video trigger option" test (covered by `feedback.spec.ts`) |
| `e2e/feedback.spec.ts` | Repoint to the disabled source `4` in the "Trigger source" group (the stub has CH4 off); keep the `aria-describedby` and Escape assertions |
| `e2e/m3-analyse.spec.ts` | Replace the "Video type is read" test with the AC1, AC2 and AC3 cases below |
| `e2e/m4-polish.spec.ts` | Delete the "Exp badge on the Video trigger" test (the marker scan of the main window already covers the wording) |
| `e2e/gallery.spec.ts` | Drop `Exp` from the Badge kinds table; repoint the disabled-option test to the new example; add the AC4 case |

Given/when/then:

- Unit, AC1: given the trigger available or blocked, edge or pulse, when rendered, then the buttons of the "Trigger type" group are exactly `Edge` and `Pulse`, and there is no `Exp` text and no experimental tooltip text. This is the only place that may need the word "video" besides the e2e absence checks.
- Unit, AC3: given an edge trigger, when Pulse is activated by keyboard, then `setTriggerKind('pulse')`; given a pulse trigger, when Edge is clicked, then `setTriggerKind('edge')`. (Pulse by click already exists.)
- E2E, AC1: given the main window, when the Trigger group is read with edge and with pulse state, then the type group has only Edge and Pulse and the Type row holds no `.badge`.
- E2E, AC2: given 1024x720 and the Trigger tab, when edge and then pulse state is shown, then the Type row is one control high and has exactly two children (label and selector).
- E2E, AC3: given the simulator stub, when Pulse is chosen by keyboard, then `set_trigger` is sent as for the click path.
- E2E, AC4: given the gallery, when read, then its text has no match for `video` or `experimental` and the Badge section has no `Exp`.

## Docs

| File | Change |
|---|---|
| `docs/prd.md` | TRG-3 row: `\| TRG-3 \| Video trigger. Not planned (#55). \| - \|`. 5.2 row mitigation: "Video trigger not offered." Section 10 question 5: remove "video trigger verification". Leave the competitor table |
| `docs/accuracy.md` | Capability row: `\| Video trigger \| Not supported \|` |
| `docs/design.md` | Delete the "Experimental feature" row of the state table; Badge inventory kinds without `experimental`; 9.2 "Type (Edge, Pulse)"; AC-I13 example becomes "for example a trigger source whose channel is off" |
| `docs/design-prototype/components.html` | Remove the Video button and both `exp` badges with the "experimental (video trigger)" caption; give the remaining Error badge a fitting caption |
| `docs/design-prototype/index.html` | Remove the Video button and the badge in the Trigger group |
| `docs/design-prototype/prototype.css` | Delete `.badge.exp` |
| `docs/design-prototype/main-window.png` | Re-render from `index.html` at 1440x900 with headless Playwright (never the user's display); view it before committing |

`tokens.css` is unchanged (`color-text-muted` has other uses).

## Verification

- `grep -rniE "video|experimental" frontend/src frontend/e2e`: only absence assertions remain (AC5).
- `grep -rniE "video|badge exp|\.exp\b|\bExp\b" docs/design.md docs/accuracy.md docs/prd.md docs/design-prototype`: only the "not planned", "not offered" and "not supported" statements and the competitor table remain.
- `npm run check`, `npm test`, `npm --prefix frontend run test:e2e` (`.claude/team/environment.md`; `accuracy_page.rs` reads `docs/accuracy.md`).

## QA notes

- AC2: look at the Trigger group at 1024x720, Edge and Pulse, also at 200 % text scale for regressions.
- AC3: simulator is enough; follow the hardware safety rules.

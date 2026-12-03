# Work plan: #64

## Work package

| WP | Owner | Branch | Depends on | Done when |
|---|---|---|---|---|
| WP1 | developer-1 | `feat/64-remove-the-text-size-setting` (directly) | G3 (approved) | Changes below made, "Nothing unused" below holds, full gate and e2e pass |

One package: the prop removal and the e2e helper change cannot pass checks separately. The uncommitted design and
document changes in the tree belong to this story and are committed with the code.

Scope rule: remove what this change leaves unused, including anything not listed here that you find. Other dead code is
not part of this story: report it, do not remove it.

## Shared signatures

```ts
// ui/graph/fit-screen.ts
export const SCREEN_MINIMUM_PX: Size; // { width: 512, height: 410 } = 32 x 25.6 rem, height rounded up
export function fitScreen(stage: Size): Size; // the minimum when the 10:8 fit is narrower or lower than it, else floored

// app/layout
export interface LayoutTier { width: WidthTier; height: HeightTier }
export function layoutTierFor(widthPx: number, heightPx: number): LayoutTier;
export interface LayoutTierDeps { viewport: ViewportSource }
```

## Production code (`frontend/src/`)

| File | Change |
|---|---|
| `app/text-scale/` | Delete the folder (`index.ts`, `text-scale.ts`, `text-scale.test.ts`) |
| `app/notifications/index.ts` | Drop `Notifications` from the type re-export (its only importer was `text-scale`) |
| `app/layout/layout-tier.ts` | Signatures above. Remove `rootFontPx`, `PixelSize`, `SCREEN_MINIMUM_REM`, `screenMinimumPx`, `ScaleSource` and the scale subscription. `BASE_FONT_PX` becomes `REM_PX = 16`, used only to convert px to rem. `sameTier` and `INITIAL_TIER` lose the field. Fix comments |
| `app/layout/index.ts` | Drop `screenMinimumPx`, `SCREEN_MINIMUM_REM`, `PixelSize` |
| `ui/graph/fit-screen.ts` | Signatures above. Remove `DEFAULT_ROOT_FONT_PX`, `MIN_SCREEN_REM`, `minScreen` |
| `main.ts` | Remove `applyRootFontPercent`, the store, its `await load()`, and the `textScale` and `ontextscale` props |
| `pages/main-window/MainWindow.svelte` | Remove both props and the `rootFontPx` pass-through. The stage minimum is a constant: `SCREEN_MINIMUM_PX.height + 56` (gutters 2 + 1.5 rem), no `$derived` |
| `pages/main-window/ScopeStage.svelte` | Remove the `rootFontPx` prop and `screenMinimumPx`; the screen is `fitScreen(screenArea)` |
| `pages/main-window/Toolbar.svelte` | Remove the imports, both props, `scaleOptions`, `settingsOpen`, `selectScale`, the `.pinned` block, and the `.pinned` and `.setting` styles with their comment. `.anchor` stays (Persist, File) |
| `pages/main-window/AnchoredPopover.svelte` | Delete |
| `design-system/icons/icons.ts` | Remove `settings` |
| `design-system/base.css` | Delete the `html { font-size: 100% }` rule and its comment |
| `ui/screenshot/draw-screenshot.ts`, `ui/screenshot/screenshot-layout.ts` | Comments only: no mention of a text scale |

## Backend (tests only)

| File | Change |
|---|---|
| `backend/features/settings/tests/ui_state.rs`, `src-tauri/src/ipc/commands.rs` (tests module) | The example namespace `app.text-scale` becomes `app.example`, the `percent` payloads become `{"value":1}` |

## Unit and component tests

| File | Change |
|---|---|
| `app/layout/layout-tier.test.ts` | Width table: the same window widths at 100 % only, without the scale helpers. Delete the `screenMinimumPx`, "carries the root font size" and "text scale changes" tests; drop `textScale` from the store test |
| `ui/graph/fit-screen.test.ts` | Minimum is `SCREEN_MINIMUM_PX`; delete the two root font tests; add the case below |
| `pages/main-window/MainWindow.test.ts` | Delete the text scale and three popover tests; add the cases below; drop `rootFontPx` from the tier fixtures; rename the `Could not save text size` fixture text |
| `ScopeStage.test.ts`, `ScopeStage.views.test.ts`, `calibration-dialog.composition.test.ts`, `MainWindow.actions.test.ts`, `MainWindow.alias.test.ts`, `shortcuts.test.ts`, `toolbar-test-support.ts` | Drop `rootFontPx`, `textScale`, `ontextscale` and the type import, as each has them |
| `design-system/icons/icons.test.ts` | Drop `settings` |

- Given tier w1, when the main window is rendered, then there is no `Settings` button and no "Text size" control, and `Screenshot` is the last toolbar button.
- Given a tier with the drawer, when rendered, then `Measurements drawer` is the last toolbar button.
- Given a stage 600 x 409.8 px, when fitted, then the screen is 512 x 410.

## E2E (`frontend/e2e/`)

**Conversion rule** for every case with a text scale: viewport `W x H` at `p` % becomes `W*100/p x H*100/p` (rounded) at
100 %. The rem layout is the same. If the result equals an existing case, delete it instead (for example 1280x900 at 125 %,
1536x1080 at 150 % and 2048x1440 at 200 % are all 1024x720). A test without an explicit viewport converts the project
default. Rename titles to match. No helper keeps a scale or percent parameter, tuple column or `REM`/`rem` factor;
expected screen minimums are `512` and `409.6` px.

| File | Change |
|---|---|
| `support/app.ts` | Remove `TextScale`, `tauriSettings` and the font size poll; signature `openMain(page, options: StubOptions = {})` |
| `support/tauri-stub.ts` | Unchanged: the initial entries parameter (now used by the AC3 test) and the persisted UI state (`m2-measure` reload) still have users |
| `tiers.spec.ts` | Apply the rule. Delete the two Settings tests, the two C-2 tests and the 125 % threshold rows |
| `fft-axis-labels.spec.ts`, `marker-gutters.spec.ts`, `marker-gutters-qa.spec.ts`, `m4-polish.spec.ts`, `a11y.spec.ts` (200 % test), `m2-measure.spec.ts` (callers) | Apply the rule; remove the local helpers' scale parameters; update callers of `openMain` |
| `a11y.spec.ts` | Remove the Settings popover step from the popover scan |
| `main-window.spec.ts` | Delete the popover and restore tests; add the cases below; the failing backend test asserts a computed root size of `16px` |
| `feedback.spec.ts` | The warning Toast comes from File, Load setup with a stubbed `load_setup` result that has warnings (pattern in `m2-measure.spec.ts`); remove `openMainWithFailingSaves`. Same timing assertions |
| `csp.spec.ts` | Replace the Settings clicks with opening the `Persist` menu (positioned with a runtime style) and assert it is visible |
| `marker-a11y.spec.ts` (BUG-42) | Repoint to the `View` and `Trigger type` Segmented groups at 1024x720: every option one line, `white-space: nowrap`, equal heights |
| `m3-analyse.spec.ts` | Toolbar fit: remove `Settings` from the name list; at 1024 px assert the drawer button ends inside the window |

Given/when/then (new, in `main-window.spec.ts`):

- AC1: given the main window, when the toolbar is read, then there is no button named `Settings` and the page has no "Text size" text.
- AC2: given no stored entry, when the app starts, then the computed root font size is `16px`.
- AC3: given a stored `app.text-scale` entry of 125, 150 and 200, when the app starts, then the computed root font size is `16px`, there is no alert, no Toast, no console error, and `load_ui_state` is not called for `app.text-scale`.
- AC4: covered by the existing 100 % tier, threshold and floor tests, which must pass with unchanged expectations.

## Nothing unused (done criterion)

Run at the repo root; put the output in the report.

1. `git grep -niE "text[-_ ]?scale|rootFont|screenMinimum|SCREEN_MINIMUM_REM|MIN_SCREEN_REM|DEFAULT_ROOT_FONT|BASE_FONT|minScreen|ScaleSource|AnchoredPopover|tauriSettings|16 \* (scale|percent)|REM\(" -- frontend/src frontend/e2e backend src-tauri`
   shows only the stored `app.text-scale` entry and its test titles in `frontend/e2e/main-window.spec.ts`.
2. `git grep -niE "text[- ]size|large text|% text" -- frontend/src frontend/e2e backend src-tauri`
   shows only the absence checks (`main-window.spec.ts`, `MainWindow.test.ts`) and the AC3 test titles.
3. `git grep -nE "^\s*settings:|'settings'" -- frontend/src/design-system` and
   `git grep -nwE "Notifications" -- frontend/src/app/notifications/index.ts` show nothing.
4. Nothing this change touched has lost its last user: for each export, prop, parameter, import, CSS class and test helper
   that the removed code used or that you edited, check for a remaining user with `git grep`, and read the `npm run check`
   output for unused variable and unused CSS selector warnings (no new ones). Re-exports in `app/layout/index.ts` that had
   no importer before this story are not part of it.
5. `npm run check`, `npm test`, `npm --prefix frontend run test:e2e` pass.

## QA notes

- AC3 on a real restart: put a saved 200 % entry in `settings.json` of an isolated config directory, start the app, check size and no message.
- Sizes unchanged: at 1024x720 and 1920x1080 the scope screen and layout match `main`.
- Toolbar at 1024x720 and below the floor: right edge padding normal, nothing pinned, `Screenshot` and the drawer button reachable by horizontal scroll.
- Document AC: `docs/prd.md`, `docs/design.md`, `docs/architecture.md` offer no text size change.

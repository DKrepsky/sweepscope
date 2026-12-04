# Memory: staff-engineer

Rules: workflow section 5. Decisions live in `docs/adr/` and `docs/architecture.md`; specs in `docs/specs/`.

## Human preferences
- G3 spec is a short broad overview; detail goes to `work-plan.md`. ADRs short.
- `libs/` is for generic pure code only; feature domain logic stays in its feature (singular feature names).

## Planning lessons
- The first package creates shared stubs (`mod` lines, empty files, call sites) so packages stay disjoint; a renamed kernel struct field or new shared type forces a first sequential package. No `ui` barrel file; no empty crates for unbuilt features.
- ts-rs files are committed by the package changing the type; `commands.ts`/`StateSnapshot.ts` only by the shell package. A new slice in `StateSnapshot` touches the shell.
- Spec review rulings go into an appended section, not rewrites of approved text.
- Stepped values keep float residue near zero, which formats as a long `pV` text: check "longest text" claims against arithmetic, not only ranges. Height thresholds live in `layout-tier.ts`, not in design.md.
- Check each formatted example against the AC's digit count; digits belong to the quantity enum in `libs/engineering-format` (a tighter AC gets its own variant).
- Anything new on screen must be planned for the PNG too (`compose-screenshot.ts` draws its own picture and has known gaps: dimming of stopped traces, no persistence ghosts).
- Removing a control: e2e often uses it as the fixture for generic behaviour (disabled reason, menu badge), so repoint rather than delete; `docs/design-prototype/main-window.png` is a rendering that goes stale too.
- New tokens also go into `docs/design-prototype/tokens.css`: list it in the work plan.
- Wrapper components: always wrap (conditional wrapping remounts the child and drops focus) and check parents that read `parentElement` or style direct children. jsdom has no Popover API.
- `app` has no markup: app-level components go to `pages/` or `ui/`. `ui` layout functions take px; `app/layout` converts rem.
- Verify claims about external runtimes and attributions before writing them; write a spike's decision rule before measuring; compare memory runs only at equal wall time.

## Architecture facts not obvious from the docs
- Media queries ignore root font-size: tiers are computed in TS. Disabled controls use `aria-disabled` with a reason.
- Presentation state is applied first and saved after; save failure is a warning, no rollback.

## Hardware and driver facts
- `capture()` cannot be cancelled; Normal sweep blocks up to the timeout; no force trigger; `configure()` is the only way to change settings (> 100 ms, all-or-nothing).
- `ScopeInfo` has no model or firmware name; permission error is `Error::Usb(rusb::Error::Access)`.
- Record is 16.4 div, screen 10 (backend crops, ADR 0011); trigger index is good to about 20 bytes only; roll overrun is inferred from elapsed time.
- Position span only about +-1.6 div on 50 mV, 500 mV, 5 V. About 21 to 24 counts/div. Zero error is a per-channel offset (about 0.7 to 1.5 mV), so rank offsets relative to range.
- The 1-2-5 range table has 2→5 gaps: "3 to 7 divisions" cannot be guaranteed.
- Frequency to 0.01 % is limited by one-sample crossing quantisation: feasible at >= 500 us/div, not at 100 to 200 us/div.

## Removal lessons
- E2E reaching small rem sizes use a smaller viewport at 16 px root (one text size since #64). The `Measurements drawer` button follows `Screenshot` at W3 and below.
- The human wants removals complete: plan the deletion of every parameter, export, CSS rule and test helper the change leaves unused, with a grep-based done criterion; no repo-wide cleanup.

# Memory: code-reviewer

Rules: workflow section 5.

## CI parity
- M2 went red on `cargo deny` because nobody ran it. CI tools are in `~/.cargo/bin`; actionlint is pinned in `ci.yml` (download to scratch; if refused, confirm `.github` is unchanged and report "not run").
- `gh pr checks` may show an older head: compare `gh pr view --json headRefOid` with HEAD.
- While QA uses the main checkout, run parity in a `git clone` of the branch in the scratchpad (`npm ci` in place would wipe their modules).
- Fix commits often break `format:check`. Background chains report done early: rerun missing steps in the foreground.
- End of every review: `git status` for scratch files (`playwright.qa.config.ts`), `git ls-files` for stray png/log, `ls ../frontend` and `backend/frontend` for stray ts-rs output.

## Rust
- Threads: Drop joins, weak handler state, locks never held across bus requests, latest-wins via `subscribe_latest`, no real sleeps or wall-clock bounds in tests.
- Loops: end conditions edge-triggered (generation counter) so Stop then Run within one poll does not continue the old session; events drained again after blocking waits; check POLL constants and multi-source latency.
- Republishing held state: synchronous revision guard, equality guard, no feedback into the source.
- Fakes: handle generation after replug, devices opened before unplug stay dead, initial Attached event, finite-value validation, test helpers `cfg(test)`.
- Files: rollback must not delete existing user data (`fs::read(..).ok()` hides non-NotFound errors); staging with create_new.
- `pub mod` matches the spec's re-export list; hand-rendered TS checked by type names too.

## Frontend and shell
- Custom capabilities include `core:event` listen/unlisten when `listen` is used; e2e stub command list is tested against `capabilities/main.json`.
- Composition: when a spec says a root wires X, check it really does; check doc paths and documented rules against the real layout and checker.
- `{...rest}` spread: which attributes and handlers override. `$props.id()` ids actually referenced. px/rem conversions at callers. Numbers duplicated across layers. Lists sliced for display that grow unbounded. Popup measurement stale on reopen.
- Screen and PNG share view and dimming rules.
- Shell commands shown to users work from any directory; embedded `printf '...'` text has a test forbidding single quotes.

## Tests and sweeps
- Lint fixture tests assert the specific rule. check-test-names skips `it.each`/`it.fails`. Look for leftover `test.fail` and `waitForTimeout`.
- After removing a concept, grep for leftover options and dead selectors; scripted replacements can join lines.
- Spec text can contradict `design.md`: verify against it.
- E2E assertions after `emit` of a new state pass instantly on the old DOM: require a wait on something only the new state shows.
- E2E stub: `connection_changed` alone does not disable controls (availability comes from `instrument_changed` controls); probe a test's "given" state in a scratch clone.

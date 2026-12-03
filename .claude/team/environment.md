# Environment and tooling (developer, qa, code-reviewer, staff-engineer)

## Shell
- The sandbox refuses compound commands (`cd` with heredocs, pipes or git; `git -C`), mostly in worktrees, and then runs nothing. Use Write/Edit for files, one plain command per call; for bulk edits write a script in the scratchpad and run `python3 -I <file>`.
- `rm -rf` on a variable path is refused. Never delete outside the repo without the human.
- A permission refusal is not to be worked around: report it.
- A blocked foreground `sleep` is such a refusal: no substitutes (`tail --pid`, `timeout N tail -f`, `sleep` inside a launch script). Run in the background and wait for the notification, or use the Monitor tool if you have it.
- Never `pkill -f <pattern>` or blanket `pkill node` (kills your own shell): `pgrep`/`ss -ltnp`, then kill by PID.

## Worktrees and parallel work
- A worktree starts from an old branch: `git checkout -b <wp-branch> <feature-branch>`. Specs and `.claude/bus/` live in the main checkout (`../../..` from a worktree under `.claude/worktrees/`).
- No `node_modules` in a fresh worktree: `npm ci --prefer-offline` in `frontend/` (a symlink breaks vite's fs allow list).
- Other agents edit and test concurrently: never `git stash`, format only your own paths, rerun transient failures. Check `git status` for strays before committing.
- Dev ports 5173/4173 are hardcoded and often taken: copy `playwright.config.ts` to an untracked temp config (e.g. 5273/4273, `npx vite --port N --strictPort`, `reuseExistingServer: false`), set `E2E_PREVIEW_PORT` (csp.spec), delete the copy and report folders after (eslint lints them).

- The session scratchpad is shared by agents running in parallel: write under your own subfolder (including Playwright `outputDir` and build `outDir`).

## Checks
- Full gate: `npm run check` and `npm test` at the repo root (`frontend/` has no `check`). E2E: `npm --prefix frontend run test:e2e`, about 6 min, run in background, read the log.
- `cargo deny check` can miss yanked crates with a stale index: run `cargo deny fetch` first.
- Prettier: run from `frontend/` (`npx prettier --write <paths>`); it does not cover the root README.
- Load-sensitive e2e (rerun alone with `--workers=1` before calling it a regression): 33 ms frame budget probe in graph.spec, WebKit Toast and tooltip timing, `gallery.spec.ts` StatusChip in WebKit.
- Clippy limit: 40 lines per function (ESLint too). Run `cargo fmt --all` before clippy.

## Hardware and display safety
- A real 6254BC is often plugged in, and the app opens it even with `SWEEPSCOPE_SIMULATOR=1`. Every automated app run: `SWEEPSCOPE_NO_HARDWARE=1` and hide USB with `unshare -rm` plus tmpfs over `/dev/bus/usb` and `/sys/bus/usb/devices`. Tell the human if it was opened.
- Never touch the user's display `:0` (they may be gaming): use Xvfb with isolated HOME and XDG dirs. Never keep screenshots of a real desktop.

# Memory: qa

Durable lessons only: decisions, conventions, pitfalls, user preferences. No task logs, no secrets. Rewrite, do not just append.

## Project facts
- Project: SweepScope, USB oscilloscope app (Tauri 2, Rust backend, Svelte 5 frontend); first device Hantek 6254BC.
- Docs: `docs/prd.md`, `docs/architecture.md`, `docs/design.md`; process: `.claude/team/workflow.md`.
- Test names must be `given ..., when ..., then ...` (TS titles need the word `when`), enforced by `tools/check-test-names.mjs`
  for e2e files too. ESLint limits (function length, complexity) are off for `e2e/**`.

## How to run things
- E2E: `npm --prefix frontend run test:e2e` (Playwright, Chromium and WebKit). Two web servers start from the config: Vite dev on
  5173 (main window `/`, gallery `/gallery.html`) and a production preview on 4173 (CSP tests). Browsers:
  `npx playwright install chromium webkit` (OS is "unsupported", fallback ubuntu24.04 build is used).
- WebKit on this host needs libavif16, libyuv0, libdav1d etc. Without sudo: `apt-get download` the debs, `dpkg -x`, copy the
  `.so` files into `~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib` (the wrapper resets LD_LIBRARY_PATH).
- Browser tests stub Tauri IPC with `e2e/support/tauri-stub.ts` (`window.__TAURI_INTERNALS__`); settings persist in
  `sessionStorage`, so a reload equals a restart. Without the stub the text scale cannot change in a browser.
- Tauri window: `npm run dev` at repo root builds and opens it (about 1 minute first time). Settings file:
  `~/.config/dev.sweepscope.app/settings.json` (`{"version":1,"ui":{"app.text-scale":{"version":1,"json":"{\"percent\":150}"}}}`);
  delete it after a test. Capture only the app window with `import -window <id>` (find id with `wmctrl -lG`).
- Kill what you started by PID (`pgrep -x sweepscope-app`, the vite PID from `ss -ltnp | grep 5173`); `pkill -f` patterns can kill
  your own shell and blanket `pkill node` is refused.

## Pitfalls and lessons
- NEVER inject input (XTEST, xdotool) on the user's real display without checking `import -window root` first: it can be a
  fullscreen game (one stray click already happened). Use Xephyr or Xvfb for GUI clicks, or skip and report the limit. Delete any
  root screenshots at once (private content).
- Playwright treats `aria-disabled="true"` buttons as not actionable: use `click({ force: true })` to test that they ignore clicks.
- Native `<dialog>` modal: Tab can leave to the browser UI (activeElement becomes body); assert it never reaches the page behind.
- Transitions (80 ms on buttons) make computed colours read mid-transition: wait 200 ms before comparing to tokens.
- Use `test.fail(cond, 'BUG-n ...')` for known open bugs so the suite stays green and flips red when the bug is fixed; remove the
  annotation in the retest.
- Graph graticule scans: background is opaque `bg-scope` (16,18,20); count runs of non-background pixels; the graticule is only
  redrawn on a size change, so force a redraw by resizing the viewport before reading it.
- axe: dim chips (40 % opacity) and `aria-disabled` controls are flagged but are inactive components; the e2e excludes them.
- Tests that compare to the screen minimum must measure against the stage (`[data-region="scope"]`), not only the screen box: the
  stage clips with overflow hidden.

## Xvfb GUI checks without sudo (worked, retest round 2)
- `apt-get download xvfb openbox libobrender32v5 libobt2v5 libstartup-notification0 libimlib2t64 xdotool libxdo3`, `dpkg -x` into a scratch dir, set
  `LD_LIBRARY_PATH` to its `usr/lib/x86_64-linux-gnu`. Start `Xvfb :77`, then `openbox` under `dbus-run-session`, with isolated `HOME`,
  `XDG_CONFIG_HOME`, `XDG_RUNTIME_DIR`, `GDK_BACKEND=x11`, `WEBKIT_DISABLE_DMABUF_RENDERER=1`, `WEBKIT_DISABLE_COMPOSITING_MODE=1`.
- Debug app (`cargo build -p sweepscope-app`) loads `devUrl` 5173, so start `npm --prefix frontend run dev` first. Right click, Inspect Element
  opens docked devtools; type into the console prompt with `xdotool type` one command at a time (a second command typed at once is lost).
  `window.__TAURI_INTERNALS__.invoke(...)` tests the capability. Window minimum: `xdotool windowsize <id> W H` is clamped by size hints.
- Stop everything by PID afterwards (app, openbox, Xvfb, vite) and delete the temp HOME.

## Pitfalls added in round 2
- Playwright `page.clock` does not work with the Svelte timers here (elements never appear); measure Toast timing with real timers and a margin.
- `addInitScript` order matters: a wrapper of `__TAURI_INTERNALS__.invoke` must be added after `stubTauri`, and `openMain` adds the stub again, so
  for failing saves call `stubTauri`, then the wrapper, then `page.goto` yourself.
- Layout thresholds: tests in `tiers.spec.ts` for each calibrated height at, and 1 px below; re-run them whenever dock or toolbar content changes.

## Status of the scaffold step
- Retest round 2 verdict PASS: BUG-1..10 and C-2, C-3 closed; open cosmetic C-1 (channel row alignment), C-4 (Marker aria-valuenow, unverified), C-5
  (Settings popover labels wrap in WebKitGTK). Window minimum is 1024 x 720 (content floor 64 x 45 rem), Stop is #f2766f.
- Known limit: banners are not counted in the height thresholds.

## CI notes (PR #1)
- Working tree may hold another agent's uncommitted edits: use a `git worktree add --detach` in the scratchpad and push `HEAD:<branch>`.

## Backend-only stories (M0 #3, device crate)
- No UI: verify by `cargo test -p sweepscope-device` (repeat 20x for flakiness), `npm run check` at the REPO ROOT (frontend has no `check` script), and inspection
  against PRD 5.1 verification markers and the driver docs (`/home/kr/workspace/hantek6xx4-lib/docs/protocol.md`, `crates/*/src/hotplug.rs`).
- Check simulator tables against PRD 5.1 (time base verified indexes 0-22, 24, 25, 27, 30; ranges 50 mV to 1 V) and that events match the real monitor
  (it replays already connected scopes). Test plan and report: `docs/specs/m0-spike/`.
- Retest pattern: after a fix round run `cargo test --workspace`, loop `cargo test -p sweepscope-device` 20x (filter `^test result` for non-"0 failed"), `npm run check` at root. Device crate has 110 tests at 30ef39c. The main tree is /home/kr/workspace/sweepscope (agent worktrees may be on other branches).

## Spike harness review (M0 #2)
- Review a spike by `git archive <commit> | tar -x -C <scratch>` (clean copy, no build artefacts), then follow the README literally. Xvfb needs an unused display
  number (check `/tmp/.X11-unix`), isolated HOME/XDG dirs, `GDK_BACKEND=x11`, `unset WAYLAND_DISPLAY`. Full release build took about 70 s.
- Harness has no duration override: cut `web/scenarios.json` (warmupS, durationS) in the scratch copy for 4 s runs. Test failure paths with `--binary /bin/false`
  and a copy of run-all.sh with a short `run_timeout_s`. Software-rendered numbers are invalid; never keep them.
- Screenshots of Xvfb windows are safe; real desktops are not (see root-screenshot rule above).

## Spike harness checks (#2, spikes/2-frame-streaming)
- Xvfb run: isolated HOME breaks rustup: also export RUSTUP_HOME=/home/kr/.rustup CARGO_HOME=/home/kr/.cargo; no CARGO_TARGET_DIR (run-all hardcodes target/release). Use Xvfb from /tmp/claude-1000/xv/root with `:94`-style unused display (X0 is the user's, others may run too).
- Background jobs ignore SIGINT: to test Ctrl+C use python Popen(start_new_session, SIGINT default) and os.killpg. `timeout` puts the app in its own group (run-all did not stop on Ctrl+C at e34f3a9).
- Never `pkill -f` patterns (kills own shell, exit 144); use pgrep and kill by PID.
- Synthetic summarize checks: clone a real JSON, drop quickRun, set configuredDurationS 60, vary drawMs.mean / ipcMs.p99 (4 ms floor, 1.5 ratio, ipc-only rule).

## M1 live view lessons (real Tauri app + simulator)
- The Tauri app ALWAYS composes `HantekCatalog`: `SWEEPSCOPE_SIMULATOR=1` does not stop it opening a plugged-in 6254BC (happened once, killed at once). Run the app
  only as `unshare -rm ./run-app.sh ...` where run-app.sh does `mount -t tmpfs none /dev/bus/usb && mount -t tmpfs none /sys/bus/usb/devices` first. Check `lsusb | grep 04b5`.
- Xvfb recipe: debs already extracted in `/tmp/claude-1000/xv/root`; env also needs `__EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/50_mesa.json`
  and `RUSTUP_HOME/CARGO_HOME`. The window shows black for ~15 s after start and clicks sent too early are lost: `xdotool windowmap/windowmove` the "SweepScope" window,
  wait, then click. Capture with `import -window root` (DISPLAY must be the Xvfb). F5 does not reload; right click, Inspect Element docks devtools, console prompt at the bottom.
- The vite dev server log prints webview console errors (`[vite] (client) ...`): grep it for capability errors (`not allowed`). Browser stubs hide capability gaps
  (BUG-1: `core:event:allow-listen` missing); always smoke the real window once.
- Drive the backend from devtools: `window.__TAURI_INTERNALS__.invoke('use_simulator',{enabled:false|true})` = unplug/replug; 20-cycle loop and `/proc/<pid>/task` count work.
- To test a capability fix without editing the repo: `git archive HEAD | tar -x` into scratch, patch, `CARGO_TARGET_DIR=<scratch> cargo build -p sweepscope-app` (~70 s with warm deps cache), run that binary.
- e2e stub now has `emit(page, event, payload)` and `sendFrame(page, bytes)` (support/tauri-stub.ts) and `wireFrame` (support/frames.ts); wait for `open_frame_stream` in the IPC log before the first frame.
  Pixel counting of traces: count bright pixels (max channel > 80) against an empty baseline; frozen traces are dimmed.

## M1 retest lessons
- Use `SWEEPSCOPE_NO_HARDWARE=1` (log line `hardware discovery is off`) together with the `unshare -rm` USB-hiding recipe: both guards, every real-app run. Scripts live in the scratchpad (env.sh, run-app.sh); `import -window root -crop WxH+X+Y` then `convert -scale` to zoom (import has no -scale).
- Window at Xvfb 1440x900 sits at 0,0: Run button (188,21), V/div `+` (177,747) and `-` (59,747), TIME/DIV `+` (738,745); devtools console prompt about (400,886) after Inspect Element. One devtools command at a time; a 20-cycle async loop in one line works (`/proc/<pid>/task` stayed 32).
- Do not wait with `pgrep -f "playwright test"` in an until-loop: the waiter matches itself. Full Playwright run takes about 4 min and is moved to the background by the harness (exit code shown is of the wrapped pipeline, read the log).
- Dry check of a shell install command: rebuild it from the source constants, `bash -n`/`sh -n`, run only the `printf` part into a scratch file and `cmp` with the shipped file; `udevadm verify <file>`. Never run the sudo part.
- At 100 ms/div the simulator's 1 kHz sine aliases (2.5 kS/s) and fills the screen: not a bug. Check the Horizontal dock badge against the Trigger section at 1440x900 (BUG-5).

## No visual snapshots
- Screenshot-comparison tests (`toHaveScreenshot`) were removed by decision of the human (cost over value). Do not add baselines or regenerate them; check looks with layout, bounding-box, token and pixel-scan assertions, and manual UI checks.

## M2 Measure lessons (real window + e2e)
- Xvfb recipe needs no sudo: `apt-get download` + `dpkg -x` into the scratchpad (xvfb, openbox, xdotool, libxdo3, libobrender32v5, libobt2v5, libstartup-notification0, libimlib2t64, x11-xkb-utils, xserver-common, libxfont2, libfontenc1, xkb-data); start `Xvfb :77 -xkbdir /usr/share/X11/xkb`. App via `unshare -rm run-app.sh` (tmpfs over USB dirs, `SWEEPSCOPE_NO_HARDWARE=1`, isolated HOME). `unshare -rm` root bypasses file permissions: test read-only errors against `/sys/...`, not a chmod 555 folder.
- Native GTK dialogs: openbox does not focus them; `xdotool windowfocus <id>` (search `--name "Save File"`), then `ctrl+a`, type the absolute path, Return. Keys typed before focus go to the main window (shortcuts fire!). The File menu stays open behind the dialog.
- Press `c` only after clicking an empty spot of the page; after devtools the webview has no focus. Real frequency numerics: devtools console loop over `invoke("get_snapshot")` reading `measurements.channels[0].measurements[0].value.value`.
- The simulator default signal is a sine (the calibrator is not selectable from the app). Sine+noise gives frequency error of +-0.04 % (R2); calibrator shape sweep is in `backend/libs/measurements/tests/qa_calibrator_frequency.rs`.
- e2e stub: `stubTauri(page, settings, { commands: { export_frame: { result|error } } })` scripts command replies; set_interpolation is acknowledged. Interpolation and tool buttons are `button[aria-pressed]`, not radios. Stub time base is not a real number (browser time cursors show odd units).
- Spare ports: copy `playwright.config.ts` to an untracked `playwright.qa.config.ts` (ports 5273/4273, report dirs in /tmp) and run with `E2E_PREVIEW_PORT=4273`; delete it afterwards. Prettier: run from `frontend/` (`npx prettier --write`), not `npx --prefix`.
- Check the tree after `cargo test --workspace`: at 6361535 it leaves `backend/frontend/` and rewrites generated TS imports (BUG-15). Restore with `rm -rf backend/frontend && git checkout -- frontend/src/api/generated`.
- Other agents merge into the checked-out branch while QA runs: note `git log -1` at start and rerun suites at the end.

## M2 retest lessons
- Debug app on a spare dev port: `TAURI_CONFIG='{"build":{"devUrl":"http://localhost:5373"}}' cargo build -p sweepscope-app` and `npx vite --port 5373 --strictPort` (check with `strings -a target/debug/sweepscope-app | grep localhost:5`). Rebuild without the override afterwards if the default is needed.
- Drive the backend from devtools: `invoke("step_setting",{target:{kind:"timeBase"},direction:1})` steps the time base; guard `v&&typeof v.value==="number"` (null value when invalid kills the loop silently). Measurements read as `get_snapshot().measurements.channels[0].measurements[0].value`.
- Native dialogs: never send keys before the dialog exists. Use `xdotool search --onlyvisible --name "Save File"`, `windowfocus`, then type; stray keys reach the main window (shortcuts open more dialogs; cancel at (957,798)). Overwrite prompt: Replace at (696,464).
- Simulator sine+noise frequency error in the real window stays above the calibrator bounds (200 us +-0.029 %, 500 us +-0.02 %, 1 ms +-0.013 %); use the library sweep (`cargo test -p measurements --test qa_calibrator_frequency`) for the AC.
- Package name of the measurement lib is `measurements`. Clean-tree check: `cargo test --workspace` then `git status --short` (ignore `.claude/memory`).

## M3 Analyse lessons (real window, bridge, wiring)
- BUG-1 class again: a feature can pass 1249 unit tests and still be dead in the real window because `main.ts` never passes `analysis` to `createLiveApp` (inert sources). Always check that each new control sends its IPC command in the real window, and that each new stream has a non-test caller (`grep` the feed creators).
- Real-window REPL without clicking: a scratch vite config (outside the repo) imports `frontend/vite.config.ts`, adds a plugin that injects `/__qa/bridge.js` and serves `/__qa/job.js` (long poll, code runs as a script tag, so the Tauri CSP does not block it) and `/__qa/res` (results as chunked image GETs); `node ev.mjs -f job.js` posts code to `/__qa/exec`. Gives `window.__TAURI_INTERNALS__.invoke`, DOM queries and `button.click()` in the real window. A syntax error in a job makes it time out (90 s). A reload job never returns a result: fire it and wait.
- Same config can hold a `transform` shim (QA_SHIM=1) that patches `src/main.ts` in memory to wire missing pieces; report those results as "with shim".
- Open a stream by hand: `invoke('open_roll_stream', {onFrame: '__CHANNEL__:' + transformCallback(cb)})`; messages arrive as `{index, message}`. Frame header: count at 28, trigger index at 40 (int32), samples from 48.
- Simulator facts: signal is a fixed 1 kHz sine; at 500 ms/div it aliases to a constant line; `SIGSTOP` of the app for 40 s produces a real gap item and a gap record in the `.ssroll` file (the simulator does report overruns). Single, Pulse (500 us pulse train = half period of the sine at level 0) and trigger position (edge 3 to 4 samples before the header index) can all be measured on it.
- Native Save dialog under Xvfb: `xdotool search --onlyvisible --name "Save File"`, `windowfocus`, `ctrl+a`, type the path, Return (worked for Record).
- Playwright `test.fail(true, 'BUG-n: ...')` inside the test; the list reporter shows an expected failure as a cross while the summary counts it as passed. Test-name checker wants `BUG-<digits>: reason` (no `M3-` prefix). Badge text includes its tooltip text: match with `^Exp\b`, not exact.
- Real-time Toast timing tests (feedback.spec.ts, WebKit) flake with three workers plus other load; rerun alone with `--workers=1` before calling it a regression. The frame budget probe (33 ms) is also load sensitive.
- Toolbar layout is the weak spot: check `[data-region=toolbar]` scrollWidth against clientWidth in roll, FFT, XY at 1440 and 1024 (`xdotool windowsize <id> 1024 720`) after any toolbar change.
- Ports used for scratch runs: vite 5373 (app), 5273 and 4273 (Playwright). Kill by PID from `ss -ltnp`; remove `playwright.qa.config.ts` when done.

## M3 final retest lessons
- Real-window recipe still works with scratchpad `qa/` (env.sh, run-app.sh, vite.qa.config.mjs bridge, ev.mjs) without QA_SHIM; rebuild with `TAURI_CONFIG` devUrl 5373. Q helpers: click by text (`startsWith`); after a click wait >= 20 ms before querying the DOM (Svelte updates async). Tab buttons for Run/Stop switch label with state.
- Roll gap on the simulator needs `SIGSTOP` longer than 0.95 x buffer span: 65536/channels x interval (4 ch at 2 ms = 32.8 s, 2 ch = 65 s). Do not call `close_*_stream` from devtools and then judge the view: the page does not reopen the stream (reload).
- Markers: measure `getBoundingClientRect` centres of `Channel n ground`, `Trigger level`, `Trigger position` against the canvas centre; found 8 px offset (BUG-M3-9). M row badge overlap and math-while-stopped stale data are easy to miss without zoomed crops.
- Settings popover text scale (100/125/150/200 %) is clickable in the real window; at 150 % the dock becomes tabs and the content scrolls.
- Full Playwright run 4.2 min on default ports; the 33 ms frame budget probe can fail under load in chromium, passes alone.

## M3 round 3 notes
- Real-window recipe in the scratchpad `qa/` worked unchanged (Xvfb :77 1440x900, vite 5373, `unshare -rm run-app.sh`); `source env.sh` before `xdotool`/`import`. Never click by a prefix like "A" in a loop (it hit Autoset and re-acquired, leaving a stale error Toast); click by exact label and use aria-label for the math operation menu (`includes("math operation")`).
- Roll quickly: Run, then 12x `step_setting timeBase +1` gives 5 s/div roll; Record button is icon-only at 1024 (aria-label "Record", stop by clicking it again).
- Final full run: cargo 1000, vitest 1263, Playwright 598 pass; the webkit Toast timing test is the usual flake (passes alone).

## M4 Polish lessons (calibration dialog, CLI, packages)
- Real-window recipe now: Xvfb binaries in an older scratchpad `root/` (extracted debs; find with `ls /tmp/claude-1000/*/*/scratchpad/root/usr/bin/Xvfb`), env.sh/run-app.sh/ev.mjs/vite.qa.config.mjs copied into the new scratchpad `qa/`. `SWEEPSCOPE_SIMULATOR_SIGNAL=shorted` makes the wizard pass; default (open sine) gives the not-shorted note. Config folder is now `$HOME/.config/io.github.dkrepsky.sweepscope` (`zero-offsets.json`, `last-setup.json`, `settings.json`): delete `zero-offsets.json` between runs; `restart.sh <signal>` kills by PID and relaunches.
- The app starts stopped; `invoke('set_running',{running:true})` to run. Frames on the wire are float32 in divisions (zero offsets cancel in the trace position), so verify applied offsets with `get_snapshot().measurements.channels[0].measurements` id `vmean` at 2 mV/div (655 uV uncalibrated vs about 0 calibrated), not with frame means.
- Wizard takes about 5.1 s per channel on the simulator. Dialog flow can be scripted through the bridge (Q helpers: tag button `[data-item=calibration] button`, `dialog[open]`).
- e2e stub now plays the calibration session (`stubTauri(page, settings, { zero })`, `zeroStub.leaveUnshorted/loseDevice/showMeasuring`); the real backend reports `channel: null` at Done (BUG-31, chips row hidden).
- CLI: copy `target/debug/sweepscope-cli` to scratch (cargo test can rewrite it), run under `unshare -rm` with tmpfs over the USB dirs and `SWEEPSCOPE_NO_HARDWARE=1`; `--config-dir` for offsets. Exit 12 test needs `/sys/...` (rootless root bypasses chmod). Normal sweep with level 20 V never triggers (exit 11).
- Accuracy guard mutation: edit `docs/accuracy.md` temporarily, `cargo test -p sweepscope-device --test accuracy_page`, `git checkout docs/accuracy.md`.
- Layout: at 150 % and 200 % text in a 1440 px window the shell is in the scroll tier and the calibration tag at the right end is cut off (C-6).
- A `.deb` for the packaging config may exist in `.claude/worktrees/*/target/release/bundle`; check its commit before trusting it. `dpkg -x` into scratch to compare icons and rule.
- Full Playwright 5 min with 662 tests; only the webkit Toast timing test flaked. Playwright dev server on a spare port needs `npm run dev -- --port 5273 --strictPort` in the copied config.
- Retest round 2 facts: CLI first-frame calibration check = 12 runs `--count 1 --config-dir <copy of offsets>` under `unshare -rm` and grep `zero_offset_applied: true`; offsets limit is 40 V (40 ok, 40.5 rejected; app keeps `zero-offsets.json.corrupt`, CLI does not). AppImage runs under Xvfb with `APPIMAGE_EXTRACT_AND_RUN=1`, isolated HOME, `unshare -rm`; it shows two X windows (wrapper named `sweepscope`, main window `SweepScope` with icon). The bundles in an agent worktree may predate the last code round: compare `strings -a` for new texts. CLI removes only the leaf of a new nested `--out`. Full Playwright takes 6 min; the 33 ms budget probe fails under load, passes alone.

## M4 hardware feedback round lessons
- Real window against a debug build needs `TAURI_CONFIG='{"build":{"devUrl":"http://localhost:5373"}}' cargo build -p sweepscope-app` (devUrl is baked in; default 5173) plus the scratchpad vite.qa.config.mjs on 5373. Rebuild after every merge (the binary can predate HEAD).
- Simulator zero error has no env hook (`set_zero_error_volts` is test-only): real-window checks cannot make a non-clipped rejection; use `src-tauri/src/integration_tests.rs` (shorted_rig, control.set_zero_error_volts) for Continue and limit cases. Open sine clips at the gate (no Continue). Backend refuses disabling the last channel.
- Playwright on spare ports: copy playwright.config.ts to `playwright.qa.config.ts` (ports 5273/4273, dev command with `--port 5273 --strictPort`) AND set `E2E_PREVIEW_PORT=4273` or csp.spec fails; delete the copy afterwards. Webkit Toast timing flakes under load (passes with one worker when the machine is quiet).
- e2e stub: `tooltipFor(calibrated)` builds the backend's 12x3 tooltip cells; `zeroStub.leaveUnshorted(page, channels, clippedChannels)`; stub plays `continue_zero_calibration`. `^\bGain\b` regex: "again" matches /gain/i.
- Tooltip bridge check: focus the tag button then read `[role=tooltip]`; set ranges with `step_setting {target:{kind:'range',channel},direction}` and probes with `set_channel {channel, patch:{probe}}`.

## Single executable lessons (#38, #37)
- CLI is the app binary: `sweepscope capture ...`. Without the Tauri CLI: `npm --prefix frontend run build && cargo build --release -p sweepscope-app --features tauri/custom-protocol` gives a working window and CLI (`target/release/sweepscope-app`).
- (Fixed 2026-11-27: the human raised `fs.inotify.max_user_watches` to 524288.) VS Code can hold every inotify watch: `tauri build`, `build --no-bundle` and `bundle` all fail with "OS file watch limit reached". No sysctl, kill or preload shim: report the packages as not built; check a developer's bundle only with its commit stated.
- Scripts in an older scratchpad pattern still work: Xvfb :77 + openbox, `unshare -rm` with tmpfs over USB. Window needs about 27 s to appear (portal timeouts). First screenshot after Run can be empty; wait 2 s.
- AppImage FUSE start does not work inside `unshare -rm`: run the CLI outside with `--simulator` only; for the window use `--appimage-mount` outside and run `$MNT/AppRun` inside the namespace. Set TMPDIR for extract-and-run: it leaves 272 MB folders.
- PWD/APPDIR negative tests: do not use `APPDIR=/tmp` when binary and cwd are under /tmp (that is a real match).
- The user may be gaming on the real display (load 15): never touch :0; expect Playwright WebKit slowness and flakes.
- Real-time Toast tests: measure inside the page (MutationObserver) from appearance, not with a wait that starts after `goto`; the info Toast "flake" was exactly that (WebKit loads the gallery 0.6 s late). Measure before calling something a flake.
- The harness safety check refuses `rm -rf` on variable targets (the whole command does not run). In scratch scripts use fresh `mktemp -d` folders and remove nothing, or remove by literal absolute path.
- To test new code through the AppImage start script without bundling: copy an extracted AppDir, swap `usr/bin/sweepscope`, run `AppRun` (label it as not an AppImage run).
- Package checks: `npm run build -- --bundles deb,appimage` (about 5 min), `dpkg-deb -x/-e` into a fresh dir, `apt-get install -s file.deb` for a dependency dry run. `gallery.spec.ts:122` (StatusChip, webkit) takes 20 s of a 30 s timeout and can time out in a full run.

## #52 lessons (FFT labels, PNG)
- Real-window QA files are rebuilt per session in the scratchpad: debs via `apt-get download` + `dpkg -x`, a vite bridge config (spare port, `/__qa/exec`), `unshare -rm` + tmpfs over USB. A real 6254BC is usually plugged in.
- Save PNGs through the real native dialog: click Screenshot, `xdotool search --sync --onlyvisible --name Save`, `windowfocus`, `ctrl+a`, type path, Return (works without a window manager).
- OS scale 200 % = `GDK_SCALE=2` on a 2400x1700 Xvfb; in-app text scale is clickable in Settings (`125 %` etc.).
- e2e: `sendSpectrumFrame` + `wireSpectrum` give FFT data (Screenshot stays disabled in FFT without it). Wire level ticks are listed from the top. To check PNG texts, wrap `fillText` (canvas align is `start`/`end`, not left/right) and decode `save_screenshot` args (see `fft-axis-labels.spec.ts`).
- Stopped graph is `data-state="live"` since #52 (only disconnected/offline is dimmed); wait on the `Acquisition state` chip instead.
- Known, pre-existing: 1024x720 Horizontal tab scrolls 15 px in WebKitGTK. WebKit tooltip delay test (`gallery.spec.ts:354`) can fail under load.

# Memory: qa

Rules: workflow section 5. Shell, port, flaky-test and safety pitfalls: `.claude/team/environment.md`.

## Basics
- Test names `given ..., when ..., then ...` (checked for e2e too). Known bugs: `test.fail(cond, 'BUG-<digits>: reason')` inside the test, removed at retest (list reporter shows an expected failure as a cross).
- E2E starts vite dev 5173 (`/`, `/gallery.html`) and preview 4173 (CSP). WebKit without sudo: `apt-get download` + `dpkg -x` libavif16, libyuv0, libdav1d etc. into `~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib`.
- No screenshot-comparison tests (human decision): use layout, bounding-box, token, pixel-scan assertions and manual checks.
- Feature can pass all unit tests and be dead in the real window (wiring in `main.ts`/composition, missing capability). Always smoke the real window: each new control sends its IPC command, each new stream has a non-test caller; grep the vite log for `not allowed`.

## Real window (no sudo)
- Xvfb: `apt-get download` + `dpkg -x` into the scratchpad: xvfb, openbox, xdotool, libxdo3, libobrender32v5, libobt2v5, libstartup-notification0, libimlib2t64, x11-xkb-utils, xserver-common, libxfont2, libfontenc1, xkb-data. `Xvfb :77 -xkbdir /usr/share/X11/xkb` (unused display), openbox under `dbus-run-session`, set `LD_LIBRARY_PATH`.
- App env: isolated HOME/XDG, `GDK_BACKEND=x11`, unset `WAYLAND_DISPLAY`, `WEBKIT_DISABLE_DMABUF_RENDERER=1`, `WEBKIT_DISABLE_COMPOSITING_MODE=1`, `__EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/50_mesa.json`, `RUSTUP_HOME` and `CARGO_HOME` pointing at the real `~/.rustup` and `~/.cargo` (resolve them before overriding `HOME`), plus the hardware guards of environment.md.
- Debug build loads the baked devUrl (default 5173): `TAURI_CONFIG='{"build":{"devUrl":"http://localhost:5373"}}' cargo build -p sweepscope-app` with vite on 5373. Rebuild after every merge. Window appears after up to 30 s; early clicks are lost. No wait loop in launch scripts: start Xvfb as its own background task, check `xdotool getmouselocation`, then openbox/app, then `xdotool search --sync --onlyvisible --name SweepScope`. Native `title` tooltips show only in a screenshot taken in a later call. PNG header check: save from the camera button (Return can be lost; click Save). Without `SWEEPSCOPE_SIMULATOR=1` and USB hidden you get the real disconnected state.
- Drive the window with `xdotool` + screenshots: a script-injection bridge (vite plugin eval) was refused by the permission classifier (#55); do not retry it. Read button coordinates from a fresh full screenshot (Pulse state shifts the dock). Click by `mousemove`, then `click`.
- Useful invokes: `set_running{running:true}` (app starts stopped), `get_snapshot`, `use_simulator{enabled}` (unplug/replug), `step_setting{target:{kind:'timeBase'|'range',channel},direction}`, `set_channel{channel,patch:{probe}}`.
- WebKitGTK can leave a 2 px focus-colour line at a marker label after blur (on main too, handed off at #62): not a new bug.
- Layout changes: dump rects in the browser on both commits (`git archive` the old one) and diff; in the real window, pixel-diff both (`import -crop ... +repage`, `compare -metric AE`). Only measurement pins write `settings.json`.
- Before launching the app, check in an earlier call that vite listens (else "Connection refused" page). Window origin under openbox: client at +1+22 after `windowmove 0 0`.
- Tooltips flip at the window edge only (#64), not at scroll containers; WebKit keeps the pin `+` sidebar overflow. BUG numbers: next free is above 46.
- "No scrollbar appears" in WebKitGTK: overlay bars fade, so burst `import` crops right after hover and prove the method on a known case.
- Screenshots lag input by one call: capture in a separate call, and do not judge a drag from the first shot. Under load the window can take minutes.
- Before/after on the same binary: `git archive main frontend` into scratch, symlink `node_modules`, set vite `server.fs.strict=false`, serve it on the devUrl port.
- Real-window hover: pace `xdotool` moves and captures (about 1 s apart) in a background driver script, or no tooltip is in the shot. openbox from extracted debs dies without a theme: point `XDG_DATA_DIRS`/`XDG_CONFIG_DIRS` at the extracted `usr/share` and `etc/xdg`.
- Layout comparisons: run rects in Playwright WebKit as well as Chromium (a WebKitGTK shift can be absent in Chromium). Check that each click took effect (dock tab row y changes with the open tab; look at every capture). For a Svelte `$effect` that shows UI, test closing it (Esc, another one, blur).
- To change state under keyboard focus in the real window: focus a control, then wheel (`xdotool click 4` is up, slower) over the Time/div stepper into roll mode. `Shift+1..4` and several design 10.4 shortcuts are not implemented (handed to PM at #66).
- Real window: Level, Time/div and Trig pos are Steppers; number fields are Vertical/math POS and pulse width. Adding a line (math `Unavailable`, roll note) or Pulse moves dock rows by 15-35 px: recompute click and wheel positions from the last shot.
- Capture: `import -window root` on the Xvfb display only (`-crop`, then `convert -scale`). Native Save dialog: `xdotool search --sync --onlyvisible --name Save`, `windowfocus`, ctrl+a, absolute path, Return; keys sent before focus hit the main window. Resize: `xdotool windowsize <id> 1024 720`. OS scale: `GDK_SCALE=2` on a bigger Xvfb.
- Config folder: `$HOME/.config/io.github.dkrepsky.sweepscope` (`settings.json`, `last-setup.json`, `zero-offsets.json`; delete between runs).

## Simulator
- Fixed 1 kHz sine (calibrator not selectable): aliases at >= 100 ms/div (not a bug); sine+noise frequency error exceeds calibrator bounds, so check that AC with `cargo test -p measurements --test qa_calibrator_frequency`.
- `SWEEPSCOPE_SIMULATOR_SIGNAL=shorted` makes zero calibration pass (about 5 s per channel); default gives not-shorted. Zero error has no env hook: rejection/Continue cases use `src-tauri/src/integration_tests.rs`. Check applied offsets via `vmean` at 2 mV/div, not frame means.
- Roll: Run then step time base to >= 500 ms/div. A gap needs `SIGSTOP` > 0.95 x 65536/channels x sample interval (about 33 s at 4 ch, 2 ms).
- Read-only errors: `unshare -rm` root ignores chmod; target `/sys/...`.

## E2E stub and layout
- `e2e/support/tauri-stub.ts`: `stubTauri(page, settings, { commands: {name:{result|error}}, zero })`, `emit(page,event,payload)`, `sendFrame`/`wireFrame`, `sendSpectrumFrame`/`wireSpectrum` (wait for the open_*_stream call first); settings persist in sessionStorage. Wrap `invoke` after `stubTauri` and `goto` yourself (`openMain` re-adds the stub).
- Repeated handle drags: a drag selects page text and the next press can be cancelled (existing, handed off at #62); call `getSelection().removeAllRanges()` first.
- Rust `autoset_run` "stopped scope ... capturing is switched off" is intermittent: rerun, and use `--no-fail-fast`.
- Cursors are disabled only with an empty graph (send a frame with channel mask 0); the `c` key needs a processed frame (retry). Disabled segmented options change widths: measure layout with channels off, not only the stub default.
- Real disabled reasons are long (`domain/view.rs`): test tooltips with them, not short stand-ins.
- No real-time sleeps in e2e (`waitForTimeout` is a review finding): `page.clock.install()` before the load, then `runFor` (drives component timers such as the tooltip delay). Toast timing: measure inside the page (MutationObserver). Transitions: wait 200 ms before reading colours. axe flags of disabled/dim controls are excluded.
- Modal `<dialog>`: Tab may go to body; assert it never reaches the page behind. To check PNG text wrap `fillText` and decode `save_screenshot` args (`fft-axis-labels.spec.ts`).
- Weak spots: toolbar overflow (scrollWidth vs clientWidth at 1024 and 1440, Yt/roll/FFT/XY), dock at 720 px high uses channel tabs, below 1024x720 is the scroll tier (one text size since #64), marker alignment against canvas centre, stale data while stopped. Rerun `tiers.spec.ts` after dock or toolbar changes. Screen minimum is measured against `[data-region="scope"]`.
- Known, pre-existing: 1024x720 Horizontal tab in FFT and XY (#56; Yt fits since #55). The snapshot's revision-0 slices are dropped by `createSlice` (initial display state: no automatic note until the mode changes), invisible to the stub: check start-up state in the real app. Trigger tab scroll in WebKitGTK: unconfirmed whether pre-existing (`main` was not run).

## CLI and packages
- CLI: `sweepscope capture ...` (the app binary; copy it to scratch first). `--simulator`, `--config-dir`; Normal sweep with level 20 V never triggers (exit 11).
- Working release build: `npm --prefix frontend run build && cargo build --release -p sweepscope-app --features tauri/custom-protocol`. Packages: `npm run build -- --bundles deb,appimage`; check with `dpkg-deb -x/-e`, `apt-get install -s`. State the commit of any bundle you test.
- AppImage FUSE fails inside `unshare -rm`: `--appimage-mount` outside, run `$MNT/AppRun` inside; extract-and-run needs a private TMPDIR (leaves 270 MB).
- If the build hits the inotify watch limit, report "not built"; no shims or sysctl.
- While others share the checkout: note `git log -1` at start, rerun suites at the end, use a detached worktree for pushes.

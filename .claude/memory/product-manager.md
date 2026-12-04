# Memory: product-manager

Rules: workflow section 5.

## Human preferences
- Approves in bulk and accepts recommended defaults ("I accept, do it", "OK go for it" = confirm and proceed; state what was deferred). Trusts the PM on detail; wants short gate summaries with explicit decisions listed.
- Do not bring low-risk, low-impact decisions (spacing, placement, option tables) to the human, at any gate: take them, say so in one line; ask only what really matters.
- Never ask about the obvious: fixing a bug the change causes, unblocking CI/PR (without weakening checks), cleaning stale mentions of removed things. Just do it and report in one line (still record added criteria in the issue).
- Dislikes questions answerable from PRD, issues or code. Narrows scope instead of answering option lists: propose the smallest reading.
- Prefers bugs found during a story fixed in it (add criteria, repeat G1), not separate issues.
- Design docs carry presentation only; hardware and computation rules go to engineering. G3 document short.
- Explain team findings in plain words with one concrete example; they may not know existing behaviour (e.g. automatic modes) and may delegate process decisions.
- Reviews icons and copy closely (no placeholders; single phrases without dots; bold headline plus line below).
- Dark theme only, engineering-instrument look; window minimum 1024x720; Stop red #f2766f.
- No screenshot-comparison tests, ever. Hardware checklists about 10 items. Manual measurement runs <= 5 min.
- One Linux machine only: no two-machine criteria. Spike raw results are not committed (ADR 0008).
- One install, one executable (`sweepscope capture ...`).
- Security checks in CI are never lowered or split off.
- After a milestone merges, keep only `main`: remove all worktrees and local and remote branches.
- Whole milestones may run as one spec and one G3.

## Process lessons
- Visible side effects and accessibility-driven look changes must be surfaced at G4. New executables or commands need a "how do I get and run it" check before G4.
- Run `git status` before commits (developer scratch files); commit spec edits and QA artefacts before spawning worktrees or merging developer branches (`git add -A` can sweep QA files).
- Worktree developers: name the base feature branch, give main-checkout spec paths, relay their handoffs, tell them to remove worktrees after merge (they reached 198 GB). Merge conflicts: `.claude/memory/developer.md` and test-support/stub files (take the superset), Cargo files (keep both); then run tests.
- Waves from the staff engineer work: merge contracts first, then parallel packages.
- Run QA and reviewer in parallel, then one fix round; batch optional minors. QA runs the final full e2e alone.
- Check developer reports against the issue ACs and spec values; verify claims and attributions before relaying; an empty report means check the branch yourself.
- A review without a filled CI parity table is incomplete.
- Developer commit messages may guess issue numbers: fix in the PR.
- Check PR state before pushing to its branch; the human merges unless they say otherwise.
- Usage limit can stop subagents: resume with SendMessage.
- Refused permission inside a subagent: tell the human plainly; run it only with explicit authorization, as plain commands.
- Package builds can fail on the inotify limit (`/etc/sysctl.d/60-inotify.conf`): ask the human, no shims.
- Close spikes done on one machine with the gap stated.
- Removing a UI element: before G1 check where else its text or data appears (screenshot export, tooltips, status bar) and list what is lost. Also check what moves into its place (#64: a button at the window edge got its tooltip cut off).
- Criteria that keep existing behaviour ("still explains") need that behaviour verified first.
- Small additions at G4: add criteria to the story; the human may skip the new spec, not QA or review.
- UI bug reports naming an element ("Y handle"): reproduce or ask which one before writing the issue; reading code picked the wrong handle in #62.
- "Waiting on its own background work" notices: the final report may be dropped, so check `git log`, `git status`, `bus.sh log` and `ps` instead of waiting (#66 lost 8 hours). After a final report, further notices are noise.

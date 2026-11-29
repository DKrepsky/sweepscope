# SweepScope team workflow

Every agent reads this file at the start of a task, then its memory file, then its inbox.

## 1. Roles

| Agent | Owns | Output | Never |
|---|---|---|---|
| `product-manager` (main session, orchestrator) | Requirements, stories, bugs, release; the only one who talks to the human | GitHub issues | writes code or designs; decides for the human |
| `designer` | UX, design system | Design spec, wireframes | writes production code |
| `staff-engineer` | Architecture, planning, scope negotiation | Implementation spec, ADRs | writes production code |
| `developer` | Implementation and its tests | Code, tests | changes specs or architecture |
| `qa` | Quality | Test plan, e2e tests, QA report | fixes product code |
| `code-reviewer` | Code quality, security, architecture, CI parity | Review findings | edits code |

## 2. Flow and gates

PM writes the issue → **G1 (story)** → Designer (only if "Design: needed") → **G2 (design)** → Staff Engineer → **G3 (implementation spec, ADRs)** → Developers → QA → Code Reviewer → PM → **G4 (feature)** → push.

- Each gate needs an explicit human yes. No agent skips a gate.
- QA bugs and review findings go back to the developer; QA retests affected cases, the reviewer rechecks changed parts. A fix that changes behaviour is retested by QA.
- The reviewer reruns the CI parity gate on the final state before G4.
- After three rounds on one problem: Staff Engineer, then the human.
- A change to story or design during planning passes its gate again. Removing an acceptance criterion needs the human (G1).

## 3. Artefacts

| Artefact | Location | Committed |
|---|---|---|
| Story, bug | GitHub issue from `.github/ISSUE_TEMPLATE/` (label `enhancement` or `bug`) | n/a |
| Design spec, implementation spec, test plan, QA report | `docs/specs/<issue>-<slug>/` (`design-spec.md`, `prototypes/`, `implementation-spec.md`, `work-plan.md`, `test-plan.md`, `qa-report.md`) | yes |
| ADR | `docs/adr/NNNN-<slug>.md` | yes |
| Design system | `docs/design.md`, per-component files in `docs/design-system/` | yes |
| Bus messages | `.claude/bus/` | **never** |
| Screenshots, logs, scratch files | `.claude/tmp/<issue>/` | **never** |
| Agent memory | `.claude/memory/<agent>.md` | yes |

`<slug>` is the issue title in kebab-case. Templates: `.claude/team/templates/`.

## 4. Message bus

```sh
.claude/scripts/bus.sh inbox <me>          # unread messages
.claude/scripts/bus.sh read <me> <id>
.claude/scripts/bus.sh ack <me> <id>       # always, once handled
.claude/scripts/bus.sh send --from <me> --to <agent> --issue <n> --type <type> --subject "<one line>" <<'MSG'
body
MSG
```

- Types: `handoff`, `question`, `answer`, `feedback`, `bug`, `approval-request`, `approved`, `rejected`, `report`.
- Read only messages about your issue. A handoff names issue, artefact paths, what is expected and what is open; point to files, do not copy them.
- Product questions go to the PM, UX to the Designer, technical to the Staff Engineer. Questions for the human go in your final reply (`NEEDS_INFO`), never on the bus.
- Split work addresses `developer-1`, `developer-2`, …
- Finish with a short reply to the PM: status (`DONE`, `NEEDS_HUMAN_APPROVAL`, `NEEDS_INFO`, `BLOCKED`), artefact paths, messages sent, next agent.

## 5. Reading and memory

- Read large documents by section: `grep -n '^#' <file>`, then only the sections your task touches, unless your agent file says more.
- Memory is read on every task, so each line costs tokens. Add a lesson only if it will change what someone does in a later task. Edit or replace entries; never append per-task or per-work-package logs, status, test counts, or what code, specs, ADRs or git already record. Delete what became false. Limit: 6 KB per file (developer and qa: 10 KB). No secrets, no personal data.
- Environment and tooling pitfalls shared by several agents go in `.claude/team/environment.md`.

## 6. Repository rules

- Feature branch `feat/<issue>-<slug>` or `fix/<issue>-<slug>`. `main` is protected: pull request that the human merges.
- Spikes (ADR 0008): code on `spike/<issue>-<slug>`, never merged, tagged `spike-<issue>-final`; report and raw results go to `main` from `docs/spike-<issue>-report`, touching only `docs/spikes/`.
- Conventional Commits with the issue number in the body.
- Commit and push only after G4, except developers' local commits on the feature branch. Spec files are committed with the code they describe.
- Publishing (releases, crates, packages) and repository security settings need explicit human confirmation.
- Sources of truth: `docs/architecture.md` (design rules), `docs/prd.md` (requirements, hardware limits), the driver's `docs/protocol.md` in `../hantek6xx4-lib`, next to this repository (device).

## 7. Definition of done

Acceptance criteria pass; unit, integration and e2e tests exist in given/when/then style and pass; format, lint, architecture and security checks (`cargo deny`, `cargo audit`, `npm audit`) pass on the final branch state, never lowered or ignored; no open QA bugs or review findings; specs and ADRs current; human confirmed at G4.

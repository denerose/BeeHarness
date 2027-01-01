# Plan review r3 — P12 central tooling + `bee update`

**Plan:** `/home/saphron/BeeHarness/.hivemind/plans/2027-01-01-po-p12-central-tooling-update.md` (revised after r2)
**Against:** `/home/saphron/BeeHarness/.hivemind/designs/2027-01-01-pp-bee-update.md` + binding keeper amendments on the P12 row of `/home/saphron/BeeHarness/.hivemind/phases/BeeHarness.md` (D3: current OR historical central content match alone permits removal — no consumer provenance).
**Prior rounds:** r1 `/home/saphron/BeeHarness/.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-plan-review-r1.md`, r2 `/home/saphron/BeeHarness/.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-plan-review-r2.md` (both read with planner dispositions; resolved items re-verified against current text, not re-litigated).
**Reviewer:** fresh cold bee-plan-review gate (did not write the plan). Findings only. Wrote this report only; no plan edits, no git mutation, no write-mode `bee init`/`bee update`. Temp scratch repo under `/tmp` removed.
**Verdict: PASS** — 0 blocking findings. 4 should-fix (S1–S4), one of which (S1, a wrong illustrative command) should be fixed before dispatch; the rest may be fixed or waived with a one-line reason.

## 1. Mechanical core

`scripts/plan-checks.sh <plan>` → exit 0:

```
boxes: 0/60
blocks: 0/0 tagged, 0 untagged
checks: clean
```

- Script findings from the plain run: **none**.
- Supplementary `plan-checks.sh --run`: prints `finding suite: command failed in sandbox: node --test tests/*.test.mjs && scripts/structure-check.sh .`. **Triage: not a plan-content finding.** The plan has no verbatim blocks, so the throwaway sandbox is empty (no tests, no structure map) and any suite can only fail there. **Sandbox-run limitation recorded** (the plan header requires this record). In its place I assessed every task's test contract for executability and ran the real plan gates read-only (below).
- Read-only supplementary commands (nothing written; `bee verify --check` reported "not written"/"would write"):
  - `bee task show <plan>` → `8 tasks · 0 done`; all eight parse.
  - `bee verify --plan <plan> --task 6 --check` → task-6 PASS (worktree+phase tests, 3 files), links PASS, structure PASS, **suite re-run `node --test tests/*.test.mjs && scripts/structure-check.sh .` PASS · exit 0 (worktree re-run of HEAD)**.
  - `bee verify --plan <plan> --task 8 --check` → cmd exit 0; only failure is the three not-yet-created test files (expected pre-implementation). **r2's B1 is confirmed fixed**: `scripts/structure-check.sh .` exits 0 (`0 findings`); the bare form exits 2 (`usage: structure-check.sh <root>`) and no longer appears anywhere in the plan.

## 2. Blocking findings

**None.**

## 3. Should-fix findings

### S1 — External reality: Task 6's example enumeration command returns nothing for ignored files (Task 6 step 1, D17)
- Plan Task 6 step 1 says to "enumerate only untracked ignored files beneath that source directory (for example with `git ls-files --others --exclude-standard -- <dir>`)".
- Verified in a temp repo with the plan's own D14 ignore rules (`.hivemind/designs/*` + `!.hivemind/designs/TEMPLATE.md`, template tracked, `a.md` present): `git ls-files --others --exclude-standard -- .hivemind/designs` prints **nothing** (`--exclude-standard` *removes* ignored files). `git ls-files --others --ignored --exclude-standard -- .hivemind/designs` prints `.hivemind/designs/a.md` — the behavior the contract sentence describes. Same result under the current whole-directory rule.
- An implementer copying the example gets a helper that copies nothing; Task 6's own pinned test (untracked `dir/*` contents are copied) would fail loudly, so it is not silent — which is why this is tiered should-fix rather than blocking. The normative sentence ("copies only untracked ignored contents") is correct; only the illustration is wrong.
- **Fix:** change the example to `git ls-files --others --ignored --exclude-standard -- <dir>` (or delete the "for example" parenthetical).

### S2 — Accuracy/test gap: the hydration source and the "tracked template not overwritten" rule are pinned only for the easy case (Task 6, D17)
- The pattern list comes from the *new task branch's* `.gitignore` (`git show <branch>:.gitignore`), but enumeration runs in the *main-checkout root* where the root's working-tree `.gitignore` decides what is "ignored". Today on that root the design template is untracked-and-ignored (`git check-ignore -v` → `.gitignore:7:.hivemind/designs/`), and it stays that way until the phase merges to main. After task 1 merges into the phase spine, the template is **tracked on the spine/task branches but untracked-ignored on the root disk**: enumeration at the root will list it, and a naïve copy overwrites the freshly checked-out tracked (new) template with the root's stale copy and dirties every later task worktree.
- The plan states the rule ("do not overwrite tracked files such as the design template") but the Task 6 test text only pins "tracked negated template is not overwritten" in a fixture where, read naturally, the template is tracked in the source root too (the case where `--others` already excludes it). The P12 run itself is the case that differs.
- **Fix:** add to Task 6's tests a fixture where the source root holds an **untracked ignored** copy of the file that is **tracked on the new task branch**, and assert the worktree keeps the branch's bytes (destination tracked-state check, e.g. `git ls-files --error-unmatch` in the new worktree, or skip any path present in the branch tree). One sentence in the contract naming "skip when tracked in the destination branch" closes it.

### S3 — Accuracy (dogfood precondition): the live consumer is dirty today, and "dirty" is unpinned (Task 4 × Task 8)
- Verified now: `git -C /home/saphron/farm-sanctuary-sim status --porcelain` → `?? .hivemind/logbook/2027-01-01-po-foundation-plan-review-r1.md`, `?? .hivemind/plans/2027-01-01-po-foundation.md` (two untracked files; the seven legacy candidates themselves are tracked). Per Task 4 and design §4 a dirty consumer with pending removals is `blocked-dirty` with no writes.
- Task 4 does not say whether untracked files count as dirty (whole-tree `git status --porcelain --untracked-files=all`, or only tracked changes / only the paths update would touch). Task 8 prepares the **harness** clean-main precondition carefully but names no consumer precondition: as written, the live write run on today's consumer would end `blocked-dirty`, exit nonzero, and the dogfood evidence would not be obtained; the plan says nothing about what to do (the keeper/consumer's owner would have to commit or stash that consumer's own in-flight plan — an action the plan should not leave implicit).
- **Fix:** (a) pin in Task 4 the exact dirtiness definition (recommended: any `git status --porcelain --untracked-files=all` output, consistent with the harness guard and the design's "do not stash or clean it") with a test for untracked-only-dirty + pending removals; (b) add to Task 8 a consumer-precondition step: run `bee update --check --repo …` first; if it reports `blocked-dirty`, stop and ask the keeper to have the consumer's owner commit or stash their in-flight work before the write run — never clean it from the harness side.

### S4 — Determinism/AXI: check-mode exit for `would-pull` and unknown-ancestry is not pinned (Task 3 × Task 5)
- Task 3 says pending updates alone do not fail and "known unsafe or unresolvable states do"; diverged and unreachable-remote are clearly nonzero. Behind → `would-pull` is a pending update (zero) but unknown-ancestry ("remote SHA unavailable locally defers") is neither clearly pending nor clearly unresolvable, and the Task 5 exit table is written per *consumer* classification only. An implementer must guess; the spawned "unknown/unfetched" fixture needs an exit assertion.
- **Fix:** add the harness-level rows to the exit table: equal/ahead/behind(would-pull) → consumer-driven exit; diverged, unreachable remote, and unknown-ancestry → stated explicitly (recommended: unknown-ancestry exits 0 with the deferred-plan line, since nothing is known unsafe; unreachable/diverged exit nonzero).

### Advisory (no tier; fold in while editing)
- Task 7's check `files:` list omits `tests/bee-init.test.mjs` and `tests/bee-design.test.mjs` although its `Files:` line and `cmd` include them — harmless (both exist; the cmd runs them) but the only remaining `Files:`/`files:` mismatch found.
- Task 1 names `.hivemind/designs/TEMPLATE.md` as `(modify)` but never says its content changes. The live-dogfood prediction (template copies equal current central) holds only if the template is force-added **unchanged**; one clause saying so keeps the seven-candidate expectation honest. (The plan already hedges that expectation "subject to the live check".)
- The plan's dogfood commands say `bee …`; `bee` is not on PATH (`which bee` → none) — run them as `node bin/bee.js …` from the main checkout. Mechanically obvious; no finding.

## 4. Independent verification of the items the dispatch singled out

| Item | Result |
|---|---|
| **Suite invocation** | **Holds.** `suite:` and task-8 check both read `node --test tests/*.test.mjs && scripts/structure-check.sh .`; `bee verify` ran that string under `sh -c` (suite re-run PASS, exit 0). Script usage verified: no-arg → exit 2, `.` → exit 0. `bee phase close` gate 1 runs the same declared suite, so the close gate is unblocked. |
| **`dir/*` hydration** | **Design sound, example wrong.** Current `syncLocalFluid` (`bin/bee.js:5676-5701`) does `if (pat.includes('*')) continue;` — confirmed it would skip `.hivemind/designs/*` today, so D17 is needed. Git ignore mechanics with glob + `!` negation confirmed in a temp repo (template tracked, other files ignored). Only caller is `phaseSuiteGate` (`bee.js:5728`) — return-shape change is void-compatible. Findings: S1 (wrong example command), S2 (source-root vs branch tracked-state case). |
| **Files/check alignment** | **Holds.** Header `targets` (16) = union of every task's `Files:` line; each `checks:` entry's `cmd` runs exactly the test files its task creates/modifies (task 6 now includes `tests/bee-phase.test.mjs`; task 7 includes both edited skills' greps). Only the advisory task-7 `files:` omission remains. `bee verify --check` resolves all check files that exist today. |
| **Phase-spine executable** | **Holds.** `/home/saphron/BeeHarness-phase3/bin/bee.js` exists; that checkout is the persistent phase worktree (`git worktree list`: detached HEAD at `cd596b2`, rested at P9 close — the loop puts it on `phase/12`). `worktreeCreate` (`bee.js:6355`) is cwd-driven: it requires the **cwd checkout** to be on `phase/<n>` (`worktreePhaseBranch`), derives the repo root from the git common dir, and names the worktree `<root>-task-<slug>`; so running the phase-spine CLI from the spine checkout after task 6 merges there yields hydrated worktrees, and the root disk used as hydration source is the main checkout (`/home/saphron/BeeHarness`) as the plan states. Task 6 itself needs no hydration (fixture-based tests). |
| **Exported registry seam** | **Holds.** Task 5 names and exports `updateMachineRegistryEntry(dir, repo, commit, date)` with a fresh-read merge; `bin/bee.js` already exports named functions (`run`, `VERSION`, `parsePlanHeader`), and tests already import from it. `readMachineRegistry`/`writeMachineRegistry` (`bee.js:227-259`) round-trip the `commit -` marker (`parts[1].slice('commit '.length)`), so D13 needs no parser change. |
| **Behind / unknown / unreachable upstream** | **Holds with S4.** D15/Task 3: ahead (exact plan + unpushed note; write mode `git pull --ff-only` → "already up to date", stage B still runs), behind (fixture fetches first so ancestry is provable → `would-pull` + deferred plan), diverged (refuse), unfetched remote SHA (separate fixture, deferred/unknown wording), unreachable remote (structured nonzero naming upstream and failed query). Git behavior (ls-remote, `merge-base --is-ancestor`, `pull --ff-only` on ahead, `@{u}`) was verified in r2 on git 2.47.3; this tree's `main` tracks `origin/main` (`git rev-parse --abbrev-ref @{u}`). Only gap: exit pinning (S4). |
| **Drift text** | **Holds.** Current hint at `bee.js:288` is `DRIFTED (pull + bee init to re-register)`; Task 2 replaces it with `DRIFTED — run bee update` and pins it in `tests/bee-machine.test.mjs`; the marker text `unapplied — bee update required` is separate. Existing tests that encode the old re-register behavior (`tests/bee-machine.test.mjs:58-72`, `tests/bee-init.test.mjs:46,142`) are in Task 2's modify set; `docs/adoption.md:56` (re-register wording) is in Task 7's. No other stale hit found by grep outside records. |
| **Clean-main dogfood** | **Holds for the harness** (`git status --porcelain --untracked-files=all` on main → 0 lines today; Task 8 requires re-verifying it empty after the merge). Close mechanics verified against `phaseClose` (`bee.js:5960-6200`): an already-merged `phase/12` yields `2 · merge · already merged (no merge commit)` and the tail/rest/delete steps continue — the plan's pre-merge-then-close tail is supported by code, not only by P9 precedent. **Gap: the consumer side (S3).** |
| **ADR-marker dogfood** | **Holds.** Both markers exist verbatim in central `roles/power-planner.md` (`Land keeper decisions in the document they change` line 37; `rare hard-to-reverse call` line 39) and `tests/bee-adr-routing.test.mjs` asserts the second. Live consumer compare (`cmp`): `keeper-secretary`, `power-planner`, `project-orchestrator` differ from central but each blob equals a historical central blob (`0de1ca6`, `f2ab9bf`, `3ad7847` via `git log --full-history` + `git rev-parse <sha>:<path>`); `task-orc.md` and `README.md` identical to current; both generic templates identical to current central on-disk. So under D3 all seven are expected removable, as the plan predicts (subject to the advisory on the unchanged template and to S3). |
| **D3 fidelity** | **Holds.** D11 and Task 4 implement current-or-historical blob equality with no consumer-provenance condition; Task 4 tests historical copies "without consumer-history proof"; Task 8 reads design §4/acceptance bullet 5 as amended; unmatched → `review-required`, untouched. The design text still says provenance is required — the plan explicitly overrides it by reference to the phase-row amendment (S6 in r1, accepted there). |

## 5. Dimension summary

| Dimension | Result |
|---|---|
| Accuracy | No blocking. Code anchors re-verified: `scaffoldReport` central-copy steps (`bee.js:500-503, 580-628`), `syncLocalFluid`, `machineStoreReport`, registry read/write, `worktreeCreate`/`worktreePhaseBranch`, `phaseClose`, `TEMPLATE_GLOSSARY_SEED` (`:4371`). S2, S3 are accuracy/test-coverage gaps in the dogfood and hydration contracts. |
| External reality | S1 (`git ls-files --others --exclude-standard` does not list ignored files — verified). Suite command, `structure-check.sh .`, ignore-negation mechanics, already-merged phase close all verified against reality. |
| Sandbox-run | Limitation recorded (no verbatim blocks; `--run` sandbox is empty by construction). Test contracts assessed for executability plus the real `bee verify --check` suite re-run (PASS). No test file named by the plan exists yet, as expected. |
| Ephemeral prose | Script clean (no modify-target marker hits). Plan prose may carry dated/live specifics (plans are not durable docs). Task 7 edits durable docs/skills — they must stay generic (AGENTS behavior-document rule); re-check at Task 7 review. No finding. |
| Determinism/AXI | Every deterministic step is script-owned (classification, history match, registry merge, exit table, counts-first summary, empty/selection states); agent judgment kept for `review-required` and the override choice. S4 is the one unpinned deterministic detail (exit semantics). Nothing claims script ownership the plan does not deliver. |
| No-globals boundary | **Pass.** Gates and lifecycles use `bee verify`, `bee task show`, `bee worktree`, `bee phase close`, bee-skill-write/-tester/-review, repo scripts and tests; no global skill or global rules file named as a dependency. |

## 6. Unverified gaps (honest limits)

- No write-mode `bee init`/`bee update` run and no live-repo git mutation (per dispatch); upstream-relationship git behavior relies on r2's temp-repo runs.
- None of the new tests exist; feasibility judged from code shape and existing fixtures, not executed. The `--run` sandbox cannot exercise them.
- Historical-match verification for the three differing consumer roles used my own `git log --full-history` + blob-hash walk on today's clones; an independent shallow clone of the harness was not exercised (Task 4 pins shallow detection via `git rev-parse --is-shallow-repository`).
- The consumer's dirty state (S3) is a snapshot of review time and may change; the missing precondition is the finding, not the current state.

## 7. Verdict

**PASS.** No blocking findings; r1's B1–B3 and r2's B1 are confirmed fixed in the current text. Fix S1 before dispatch (one-token correction to an illustrative command verified wrong); fix or waive S2–S4 with a one-line reason recorded beside each in this report. A fix round changes only prose contracts (no verbatim code), so a fresh re-review is needed only if the planner alters task scope, dependencies, or the declared checks.

## Planner disposition before dispatch

- **S1 — FIXED:** the example now includes `--ignored`.
- **S2 — FIXED:** task 6 skips paths tracked in the destination branch and pins the source-untracked/branch-tracked split-byte fixture.
- **S3 — FIXED:** dirtiness includes untracked files; task 8 stops on `blocked-dirty` and requires the keeper/consumer owner to handle its in-flight work.
- **S4 — FIXED:** equal/ahead/behind use consumer-driven status; unknown ancestry exits 0 deferred; diverged/unreachable exit nonzero.
- **Advisories — FIXED:** task-7 check files include both test files; the design template is force-added unchanged; dogfood uses `node bin/bee.js` from main.

No should-fix finding is waived. Only prose contracts changed after PASS; task scope, dependencies, and declared check commands did not change, so r3's verdict stands without another full review.

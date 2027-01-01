# Plan review r1 — P12 central tooling + `bee update`

**Plan:** `/home/saphron/BeeHarness/.hivemind/plans/2027-01-01-po-p12-central-tooling-update.md`
**Against:** `/home/saphron/BeeHarness/.hivemind/designs/2027-01-01-pp-bee-update.md` + the P12 row in `/home/saphron/BeeHarness/.hivemind/phases/BeeHarness.md` (kickoff D1–D7; D3 loosened — current OR historical central content match alone permits removal, no consumer provenance).
**Reviewer:** cold bee-plan-review gate (did not write the plan). Findings only; no edits made to the plan or any other file except this report.
**Verdict: FAIL** — 3 blocking findings (B1–B3), 10 should-fix (S1–S10). Details below.

## 1. Mechanical core

`scripts/plan-checks.sh <plan>` (exit 0):

```
boxes: 0/59
blocks: 0/0 tagged, 0 untagged
checks: clean
```

- Script findings: **none** (nothing to triage). Targets all reachable/existing as tagged; no ephemeral-prose marker hits in modify-targets; no fenced blocks, so the path-tag rule has nothing to check.
- `--run` not executed: there are no extracted verbatim blocks, so the sandbox would run the suite against nothing the plan supplies. **Sandbox-run limitation recorded:** the plan's own header calls for a recorded waiver; this report is that record of the limitation. Instead, each task's test contract was assessed for whether it can be executed as written (see S-findings). Tests named by the checks (`tests/bee-role.test.mjs`, `tests/bee-update*.test.mjs`) do not exist yet (expected; `bee verify --plan … --task 3 --check` reports exactly that missing file).
- Supplementary read-only commands run: `bee task show <plan>` → `8 tasks · 0 done` (task list parses, all eight accounted); `bee verify --plan <plan> --task 3 --check` (fails only because the new test file is absent); `git`/`node` versions (git 2.47.3, node v24.20.0).

## 2. Blocking findings

### B1 — Accuracy / logic: a legacy consumer that is not yet registered can never be migrated (Task 2 × Task 5)
- Task 2 (plan lines ~93–95): when init finds legacy central copies it "reports `bee update required` and does not advance **or create** an applied-version entry."
- Task 5 (~127): `--repo` "require[s] an exact registry entry; reject an unregistered path"; all-registry mode only reads registry entries.
- Result: a consumer with old copies on a fresh machine (or any never-registered clone) can neither register (init refuses to create the entry) nor be updated (update only touches registered repos). The migration the whole phase exists to deliver is unreachable for that repo. The live consumer (`/home/saphron/farm-sanctuary-sim`, registered) happens to dodge it, so the dogfood would not expose it.
- **Fix:** pick one and pin it with a test in Task 2/5: (a) init registers the repo with an explicit "unapplied" marker (e.g. `commit -`; `readMachineRegistry` at `bin/bee.js:227-246` only requires `parts[1]` to start with `commit `, so the parser already tolerates it) and `update` treats a marker entry as "needs migration, never current"; or (b) `bee update --repo <path>` may register-then-migrate an unregistered repo that has a `.hivemind`. State the registry-help/drift text (`machineStoreReport` at `bee.js:~300` says "pull + bee init to re-register") for the marker case.

### B2 — Accuracy: the central `designs/TEMPLATE.md` is not tracked content, so "central template resolved from `REPO_ROOT`" is not delivered by git
- Verified: `.gitignore` line 7 is `.hivemind/designs/` (so `.hivemind/designs/TEMPLATE.md` is ignored; `git check-ignore -v` confirms). `git ls-files` lists only `.hivemind/phases/TEMPLATE.md`; the design template left the index in commit `99ae494` ("untrack derived views and fluid stores"). The PO inbox (IN item on P12) itself says designs are "local-fluid until design pickup".
- Consequences the plan does not address:
  1. `git pull --ff-only` never updates it, and a fresh harness clone (another machine, and every spawned-fixture clone in Task 3/4) has **no** design template → `bee design new` (Task 1), the central-template tests (Task 1), and design-template legacy detection/removal (Task 4) cannot run against a clone.
  2. The historical walk in Task 4 (`git log --format=%H main -- .hivemind/designs/TEMPLATE.md`) returns `99ae494` (the untracking commit) and `4e4eeef`; `git show 99ae494:<path>` fails (file absent in that commit). The plan says nothing about skipping deleting commits.
  3. In a task worktree the file is also absent (it is exactly the IN-019 local-fluid case). Tasks 1, 2 and 7 need it in their worktrees to pass (`bee-design.test.mjs` and init tests read it from `REPO_ROOT`), but Task 6 (which fixes hydration) is "dispatch in parallel" with no ordering before them.
- **Fix (keeper/PO decision, then reflect in the plan):** either (a) track the design template (un-ignore `.hivemind/designs/TEMPLATE.md` with a `!` rule and `git add -f`), making it genuinely central and pull-delivered; or (b) ship it from a tracked location (e.g. under the `bee-brainstorm` assets — `skills/thinking/bee-brainstorm/assets/design-doc-template.md` already exists) and have resolution use that; or (c) explicitly declare the design template out of the migration/central-update scope and say how fresh clones obtain it. Whichever is chosen, order Task 6 first (or hydrate manually) for Tasks 1/2/7, and tell the Task 4 walk to skip commits where the path does not exist. Update the structure/`.gitignore` implications in the targets header if (a) is chosen.

### B3 — Accuracy: `--check` wording/classification is wrong in the plan's own dogfood sequence (Task 3 × Task 8 × Phase exit)
- Task 3 (~103–104) models the upstream comparison as only equal / different, and "different means `would-pull` … post-pull plan deferred."
- Phase exit/Task 8 order: merge tasks into **local** main → run `bee update --check --repo …` → write run → only later `bee phase close 12` pushes. At check time local `main` is **ahead** of `origin/main`, so `ls-remote` returns a different hash, and the command would print `would-pull` + deferred plan when nothing is pullable. That defeats the dogfood's first step ("inspect every reported path") and contradicts design acceptance ("exact consumer classifications when central is already current").
- **Fix:** classify ahead/behind/diverged/unknown: after `git ls-remote`, if the upstream SHA exists locally, use `git merge-base --is-ancestor <upstream> HEAD` (ahead → exact plan, note "N local commits unpushed"; behind → `would-pull`+deferred; diverged → refuse with ff-only failure preview; SHA not present locally → deferred). Add an "ahead of upstream" case to the Task 3 spawned fixtures, and make write-mode `git pull --ff-only` on an ahead tree explicitly pinned ("already up to date", stage B runs).

## 3. Should-fix findings

### S1 — Accuracy: Task 4 modifies a file only Task 3 creates, yet declares no dependency on it
Task 4 header "Depends on: tasks 1 and 2" but lists `modify tests/bee-update.test.mjs` (created in Task 3) and its check runs that file. Dispatched in parallel with Task 3 it has no file to modify. Both also edit `bin/bee.js`. **Fix:** "Depends on: tasks 1, 2, 3" (or have Task 4 only create its own test file).

### S2 — External reality: `git status` is not read-only for `--check`
Task 3 requires a clean-tree check and a hash of the complete temp harness before/after `--check` (~105–106). Verified: a plain `git status --porcelain` rewrites `.git/index` when stat data is stale (sha256 of `.git/index` changed after `touch` + `git status`; unchanged with `git --no-optional-locks status`). A hash over the whole tree incl. `.git` would then flake, or `--check` would violate "zero writes". **Fix:** spec `git --no-optional-locks status --porcelain --untracked-files=all` (and `GIT_OPTIONAL_LOCKS=0`) for every inspection git call in check mode, and pin that in the test (hash includes `.git/index`).

### S3 — Accuracy/Determinism: the harness's own registry entry and exit semantics are unspecified
Design §3 says the harness is a registry entry but not a consumer; Task 5 (~126) only says "skip migration … while still reporting its state". The classification set has no value for it, yet "write mode exits 0 only when every selected consumer is `current` or `updated`." The live registry entry for the harness is stale (`b7e7397…`, verified in `~/.bee/registry.toon`), so all-registry runs would report it forever or exit nonzero. **Fix:** say the harness entry is classified `current`/`updated` and its applied commit advances to HEAD after stage A, and pin it in the machine tests. Also define "known blockers" for `--check` exit (does `review-required`/`blocked-dirty`/`missing` fail the check? design §3: "known unsafe or unresolvable changes do") as an explicit per-classification exit table for both modes. Also state that the live dogfood's write run mutates the real `~/.pi/agent/settings.json` and `~/.bee/registry.toon` (harness entry + consumer); Task 8 currently only limits scope to "not all-registry".

### S4 — Accuracy: `roles/README.md` treated as both a role and a legacy support file
Task 1 resolves "central `roles/<name>.md`" and the enumerator lists "central `roles/*.md`, legacy `roles/README.md`" as if README were separate, but `roles/README.md` exists in the harness (verified `ls roles`: `README.md` plus four roles) so `bee role list/show README` would treat it as a role. **Fix:** exclude `README.md` from role names (list/show/path/unknown-name lists) and keep it only as a migration candidate; add a test.

### S5 — Accuracy: `syncLocalFluid` cannot report what Task 6 asks it to report
Task 6 says "reuse the existing `syncLocalFluid` … report copied relative paths and deliberately skipped glob/absent/unreadable paths on stderr." The current helper (`bin/bee.js:5676-5706`) returns nothing and swallows everything; it is also shared with `phaseSuiteGate`. **Fix:** say the helper is modified to return `{copied, skipped}` with its existing callers unchanged (void-compatible), and pin phaseSuiteGate's behavior unchanged in a test. Note the source is the repo-root disk (common-dir dirname) while `worktree create` is normally run from a phase worktree — state that this is intended.

### S6 — Accuracy (superseded design text): Task 8's cross-check will run against a stale acceptance bullet
The plan correctly overrides the design with D3 (D11), but the design file still says "Identical to a historical version … with clean provenance in the consumer … only when the consumer's git history shows `bee init` added the file" (§4) and acceptance bullet 5 ("historical copies **with clean consumer provenance** migrate"). Task 8 tells the implementer to "cross-check the design's ten acceptance bullets." **Fix:** add to Task 8 that bullet 5 and §4 are read as amended by D3 (or have the planner/keeper amend the design before dispatch); otherwise a literal cross-check will demand provenance tests or flag a "weakened" assertion.

### S7 — Accuracy: Task 7's sweep omits surfaces that assume consumer-local role files; skill edits have no skill-gate
Verified: `skills/thinking/bee-handoff/SKILL.md` lines 17, 28–31, 70 tell the agent to read "the role file"/"root rules, role files" and `skills/thinking/bee-pickup-handoff/SKILL.md` line 41 lists "the role files"; only the pickup skill is in the plan's targets (and its grep check only proves the string `bee role show` appears). `docs/adoption.md` line 55 ("git pull … then re-run bee init") and `README.md` lines 20/59 also describe roles. **Fix:** include `skills/thinking/bee-handoff/SKILL.md` in targets/checks (or state it is role-location-agnostic and why), and assign the bee-skill-write lifecycle (cold-test + skill-review) to the two edited skill docs — the plan's only gate is `grep -q`. Keep Task 7's instruction not to touch the harness README's own `roles/` description.

### S8 — Determinism/External reality: the historical-match procedure is under-specified in ways that change outcomes
Task 4 (~118): "walk `git log --format=%H main -- <path>` and compare `git show <sha>:<path>`." Verified gaps: (a) `git log` without `--follow` misses renamed history — `.hivemind/phases/TEMPLATE.md` was renamed from `templates/phases.md` (`b1c3a07`, R100) and before that `docs/templates/phases.md`; a copy made before the move would be `review-required`, which is safe but should be a stated decision, not an accident; (b) a deleting commit (`99ae494`) makes `git show` fail — define as skip; (c) comparing by blob hash (`git rev-parse <sha>:<path>` vs `git hash-object --no-filters <file>`) is cheaper and byte-exact, avoiding text decoding/EOL conversion; (d) shallow detection: plan says "missing or shallow history … reviews" — specify using `git rev-parse --is-shallow-repository` so a shallow harness clone is reported as the cause, not "unmatched". Live check done: the consumer's three differing roles all match historical central commits (`keeper-secretary`@0de1ca6, `power-planner`@f2ab9bf, `project-orchestrator`@3ad7847) and its README, task-orc, and both templates equal current central, so the dogfood is expected to classify all 7 candidates removable — Task 8 can pin that expected set for the reviewer.

### S9 — Determinism/AXI: output contracts and a hard-to-test seam are not pinned
(a) `bee update` empty state (zero registry entries, or `--repo` with no match) and structured-error shape are not specified; AXI requires definitive empty states and counts first — add a test. (b) Task 5's "concurrent unrelated registry insertion between inspection and write" cannot be timed in a spawned CLI test without a seam. **Fix:** name a deterministic seam (e.g. an in-process call of the registry mutation helper after a stale snapshot, or a test-only env hook between inspection and write) and state which tests are in-process vs spawned. (c) Task 1 "empty registry" in the role-test list is ambiguous (roles dir vs machine registry) — say which.

### S10 — Accuracy/scope trace: the "deferred ADR-routing consumer-role migration" named in the P12 row is not traced to a task
The row says P12 includes that migration. The plan covers it only implicitly through the dogfood deleting the consumer's central-role copies. **Fix:** name it in Task 8 (or the header) and add the verification that after the live run `bee role show power-planner` (and the others) from the consumer repo returns the central text that carries the ADR-routing changes (`tests/bee-adr-routing.test.mjs` is currently a check file only in Tasks 2 and 7).

Also (test-fixture note, folded into S-scope rather than a separate finding): Task 3/4/5 spawned tests say "temporary harness clones" but a `git clone` contains only committed content, not the working `bin/bee.js` under test. The plan should state that fixtures are built by copying the working `bin/`, `roles/`, `skills/`, templates into a temp repo that is committed and pushed to a local bare remote, with a second upstream commit that changes a visible marker to prove "updated-code execution."

## 4. Dimension summary

| Dimension | Result |
|---|---|
| Accuracy | B1, B2, B3; S1, S3, S4, S5, S6, S7, S10. Claims about `scaffoldReport`, `cmdInit`, `machineStoreReport`, `ensureManagedBlock`, `designNew` (uses `REPO_ROOT/.hivemind/designs/TEMPLATE.md`, `bee.js:3178`), `syncLocalFluid`, `cmdWorktree` dispatch, `TEMPLATE_GLOSSARY_SEED`, and `run` dispatch (no `role`/`update` yet) are accurate as described. Header targets/checks resolve; `structure.map` allows every new path. |
| External reality | S2 (`git status` writes the index, verified empirically), S8 (`git log` rename/deletion behavior, verified). `git ls-remote`, `git pull --ff-only`, `rev-parse --show-toplevel` exist as assumed (git 2.47.3). B2 (ignored template), B3 (ahead-of-upstream). |
| Sandbox-run | Not applicable — no verbatim blocks. Limitation recorded in §1; test contracts assessed on paper plus read-only `bee verify --check` (missing-file failure as expected). Spawned-test feasibility issues: S2, S9, fixture note. |
| Ephemeral prose | Clean: no script hits. Plan prose carries dated dogfood instructions (`/home/saphron/farm-sanctuary-sim`) — fine in a plan (not a durable doc); Task 7's doc rewrites must not inherit such specifics (plan already says behavior docs stay generic via AGENTS rules; re-check at review of task 7). |
| Determinism/AXI | Mostly good: every deterministic step (classification, registry merge, migrations) is assigned to the CLI; judgment kept for review-required. S3, S8, S9 are unassigned/under-pinned deterministic details (exit table, history procedure, empty states); no step claims script-ownership it doesn't deliver. |
| No-globals boundary | Pass. All gates/verification use `bee verify`, `bee task show`, `bee phase close`, repo scripts and repo tests; no global skill or global AGENTS.md dependency. Only caveat: S7 (skill edits should use the repo's own skilldev gates, not global ones). |

## 5. Unverified gaps (honest limits)

- Did not execute any write-mode `bee` command, `bee init/update`, or git mutation (per dispatch). Behavior of `git pull --ff-only` on a branch ahead of upstream is from git semantics, not run against the live repo.
- `--run` sandbox not exercised (no blocks); spawned-test feasibility judged from the code shape, not from running any of the new tests.
- The exact text of docs/adoption.md / how-to-be-a-bee.md beyond the grep-located lines was not fully audited for staleness; that belongs to Task 7's review.
- Did not verify behavior of `git log` history simplification (`--full-history`) on merge-heavy history beyond the rename/deletion cases above.

## 6. Verdict

**FAIL.** Blocking: **B1** (unregistered legacy consumer unreachable), **B2** (design template is untracked/ignored, so not central-by-git and absent from fixtures/worktrees), **B3** (ahead-of-upstream misreported as `would-pull` in the plan's own dogfood sequence). Fix B1–B3 (two need a keeper/PO decision: B1's mechanism, B2's template home), address or waive S1–S10 (waivers written one line beside the finding), and dispatch a fresh re-review.

## Planner disposition before r2

- **B1 — FIXED:** D13 and tasks 2/5 now register never-registered legacy consumers as `commit -` (unapplied), preserve registered-only update scope, and require successful migration before advancing the version.
- **B2 — FIXED:** D14 and task 1 track only `.hivemind/designs/TEMPLATE.md` through a narrow ignore exception; task 6 runs first; task 4 skips deleting commits.
- **B3 — FIXED:** D15 and tasks 3/8 classify ahead/behind/diverged/unknown; ahead gives exact plans and write mode still runs stage B.
- **S1 — FIXED:** task 4 now depends on tasks 1, 2, and 3.
- **S2 — FIXED:** task 3 mandates optional-lock suppression and hashes `.git/index` in the zero-write probe.
- **S3 — FIXED:** task 5 defines harness-entry and per-classification exit behavior; task 8 discloses live settings/registry writes.
- **S4 — FIXED:** task 1 excludes `roles/README.md` from role resolution and pins a test.
- **S5 — FIXED:** task 6 modifies the helper to return copied/skipped lists and pins phase-suite behavior.
- **S6 — FIXED:** task 8 explicitly reads §4 and acceptance bullet 5 through keeper D3 on the phase row; no provenance test is demanded. The keeper's ruling is already durable on the row, so no design-text edit is required for execution.
- **S7 — FIXED:** bee-handoff is a target and check; both edited skills require the bee-native write/cold-test/review lifecycle.
- **S8 — FIXED:** task 4 pins blob comparison, full history without rename following, deleting-commit skips, and explicit shallow detection.
- **S9 — FIXED:** task 5 pins empty/selection output and an in-process stale-snapshot registry seam; task 1 names a central-role empty fixture.
- **S10 — FIXED:** task 8 explicitly proves the deferred ADR-routing role migration through central `bee role show/path` from the consumer.
- **Fixture note — FIXED:** task 3 requires copying working implementation files into a committed temp harness and adding a visible second upstream change.

No should-fix finding is waived. The no-verbatim-block sandbox limitation remains recorded above.

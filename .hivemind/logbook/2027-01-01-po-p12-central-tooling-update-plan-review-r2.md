# Plan review r2 — P12 central tooling + `bee update`

**Plan:** `/home/saphron/BeeHarness/.hivemind/plans/2027-01-01-po-p12-central-tooling-update.md` (revised after r1)
**Against:** `/home/saphron/BeeHarness/.hivemind/designs/2027-01-01-pp-bee-update.md` + binding keeper amendments on the P12 row of `/home/saphron/BeeHarness/.hivemind/phases/BeeHarness.md` (D3: current OR historical central content match alone permits removal — no consumer provenance).
**Prior round:** `/home/saphron/BeeHarness/.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-plan-review-r1.md` (read with planner dispositions; resolved items re-verified independently below, not re-litigated).
**Reviewer:** fresh cold bee-plan-review re-review. Findings only. Wrote this report only; no plan edits, no git mutations, no write-mode `bee init`/`bee update`.
**Verdict: FAIL** — 1 blocking finding (B1), 7 should-fix (S1–S7). All of r1's B1–B3 and S1–S10 are confirmed fixed in the text (one new blocker is a defect r1 missed, not a regression from the fixes).

## 1. Mechanical core

`scripts/plan-checks.sh <plan>` → exit 0:

```
boxes: 0/60
blocks: 0/0 tagged, 0 untagged
checks: clean
```

- Script findings from the plain run: **none** to triage.
- Supplementary `plan-checks.sh --run`: prints `finding suite: command failed in sandbox: node --test tests/*.test.mjs && scripts/structure-check.sh`. **Triage: not a plan-content finding** — there are no verbatim blocks, so the sandbox holds nothing (no `tests/*.test.mjs`, no structure map) and the suite can only fail there. Recorded as the **sandbox-run limitation** the plan header anticipates (it asks for a recorded waiver; this line is that record). Test contracts were instead assessed on paper plus read-only `bee task show` / `bee verify --check` (below). Note the suite string *also* has a real defect independent of the sandbox — see B1.
- Read-only supplementary: `bee task show <plan>` → `8 tasks · 0 done`, all eight parse. `bee verify --plan <plan> --task 8 --check` and `--task 6 --check` (neither wrote a logbook: "not written").

## 2. Blocking findings

### B1 — Accuracy / External reality: the declared suite and Task 8's check call `scripts/structure-check.sh` with no argument, which exits 2 (usage) — the suite can never pass
- Plan line 63 (`suite: node --test tests/*.test.mjs && scripts/structure-check.sh`), check `task-8` (line ~69), Task 8's "Run …" step, and the matching header prose.
- Verified: `scripts/structure-check.sh` line 20 `[[ $# -eq 1 ]] || usage`; running it bare prints `usage: structure-check.sh <root>` and exits **2**; `scripts/structure-check.sh .` exits 0 (`0 findings`). The existing precedent (P4 plan) uses `bash scripts/structure-check.sh .`. `bee verify --plan <plan> --task 8 --check` already reports `FAIL · exit 2: usage: structure-check.sh <root>`, and `--task 6 --check` reports the merge-level suite re-run `FAIL · exit 2 … worktree re-run of HEAD` even though task 6's own check passes.
- Impact: task 8 can never verify; every phase-level `bee verify` suite re-run fails; and `bee phase close 12` gate 1 runs the plan's suite, so the mechanical close would refuse. The implementer would be misled into "fixing" passing code.
- **Fix:** change the suite and the task-8 check (and task 8's step text) to `node --test tests/*.test.mjs && scripts/structure-check.sh .` (or `bash scripts/structure-check.sh .`). Note `tests/structure-check.test.mjs` already covers the script inside the test suite, so the tail is a belt-and-braces check; either way it must carry the root argument.

## 3. Should-fix findings

### S1 — Accuracy: D14's glob ignore rule silently ends `syncLocalFluid` hydration of every other design doc (Task 1 × Task 6)
- D14/Task 1 replace `.hivemind/designs/` with an ignore-contents rule plus a `!` exception. Git requires the glob form (verified in a temp repo: `.hivemind/designs/*` + `!.hivemind/designs/TEMPLATE.md` ignores `d.md`, tracks the template, and a merge over an ignored on-disk copy succeeds silently).
- But `syncLocalFluid` (`bin/bee.js:5676-5706`) skips any pattern containing `*` and would try to stat the literal `!…/TEMPLATE.md` line (harmless, absent → skipped). After the rule change, task worktrees and the phase-suite throwaway tree no longer receive the local design docs — including the design this plan cites (`Design doc:` header) that Task 8 is told to cross-check. Suite tests use temp fixtures so the suite is not affected; the implementer-facing spec is.
- **Fix:** either say `syncLocalFluid` also treats a plain `dir/*` pattern as "copy the directory's untracked contents" (and pin it in Task 6's tests along with negation-line skipping), or state that workers read the design by its absolute main-checkout path and Task 6's test asserts the glob/negation lines are skipped without error. Task 6 currently tests only "a glob-ignored path that is not copied" in the abstract.

### S2 — Accuracy (IN-005): several tasks' `Files:` lines and check commands disagree with the header targets
- Task 1 `Files:` omits `.gitignore` and `.hivemind/designs/TEMPLATE.md` (header lists both; step 1 changes them).
- Task 6 `Files:` omits `tests/bee-phase.test.mjs`, which its second step says to extend; its check `cmd` (`node --test tests/bee-worktree.test.mjs`) does not run that file although the `files:` list names it — the "pin phaseSuiteGate's existing behavior" contract is unexecuted by its own gate. **Fix:** add `tests/bee-phase.test.mjs` to the task-6 cmd and Files line.
- Task 7 `Files:` omits `skills/thinking/bee-handoff/SKILL.md` although body, header target, and check all include it.
- **Fix:** reconcile the three `Files:` lines with header targets.

### S3 — Accuracy (execution seam): Task 6's "dispatch first so later tasks inherit hydration" only works with the right executable
- Task worktrees are created by whichever checkout's `bin/bee.js` is invoked (`worktreeCreate`, `bin/bee.js:6354`; `bee` is not on PATH here — `node bin/bee.js` from a checkout). If the main checkout's CLI (without task 6) creates task 1's worktree, the untracked design template is absent there and `bee-design.test.mjs`/init tests fail (the IN-019 case). **Fix:** one line naming the invocation (create later task worktrees with the phase tree's updated executable after task 6 merges) or the manual hydration fallback.

### S4 — Determinism/accuracy: Task 5's in-process stale-snapshot test needs an export the plan does not provide
- `bin/bee.js` exports only `run`, `VERSION`, and `parsePlanHeader` (lines 19, 126, 3280). The plan's deterministic seam ("retain a stale snapshot … invoke the mutation helper") cannot call an unexported helper. **Fix:** say the registry mutation helper is exported for test use (or name an env/argument seam), and list it under Task 5 **Provides**.

### S5 — Accuracy/AXI: check-mode upstream classification has an unpinned gap between "behind" and "unknown"
- D15/Task 3 classify by `git merge-base --is-ancestor` against a remote SHA from `git ls-remote`. In the common real case (remote advanced, local never fetched) the remote SHA is **not present locally**, so the state is "unknown/deferred", not "behind" — the plan's "behind → `would-pull`" is reachable only if the SHA is already local (e.g. a prior fetch). The plan's spawned "behind" fixture must therefore fetch first, or its assertion will observe the unknown wording instead. Also unspecified: output/exit when the remote is unreachable. **Fix:** say the behind fixture performs a fetch (and a separate fixture pins the unfetched-remote wording), and pin unreachable-remote output and exit (structured, nonzero unless documented otherwise).

### S6 — Accuracy: generic drift wording after the registry semantics change
- `machineStoreReport` (`bin/bee.js:267-312`) prints `DRIFTED (pull + bee init to re-register)` for any commit mismatch. After Task 2, init no longer re-registers an existing consumer, so that line becomes wrong for ordinary (non-marker) drift too; the plan pins new text only for the `commit -` marker ("Drift output for the marker says …"). **Fix:** state that the general DRIFTED hint now says `run bee update` and pin it in `bee-machine.test.mjs`.

### S7 — Accuracy/determinism: dogfood preconditions and the ADR-routing verification lack concrete, checkable content (Task 8)
- Stage A refuses a harness tree that is dirty "including untracked files". The live harness root carries tracked, frequently-modified state (e.g. `.hivemind/inbox.toon`) — the dogfood sequence should state that the harness main is clean (such state committed) before `bee update --check`/write, or the first live step refuses for the wrong reason.
- "verify the returned central role text carries the ADR-routing amendments" names no marker. The live consumer's `keeper-secretary`, `power-planner`, and `project-orchestrator` copies currently differ from central (verified with `cmp`), `task-orc` and `README` are identical; pin the expected removal set and the text marker to assert (a grep against the central role files, consistent with `tests/bee-adr-routing.test.mjs`), so the evidence is a check, not a reading.

## 4. Re-verification of r1 fixes (independent)

| r1 | Result |
|---|---|
| B1 unapplied registration | **Holds.** D13 + Task 2/5: never-registered legacy consumer registers `commit -`; `readMachineRegistry` (`bin/bee.js:227-246`) accepts it (`parts[1]` starts with `commit `); `writeMachineRegistry` round-trips it; update treats it as needing migration, advances only after success; `--repo` still requires an exact entry, which now exists. Existing-entry and harness exceptions consistent. Only residual: S6 wording. |
| B2 tracked template / ignore mechanics | **Holds with S1.** Verified `.gitignore` line 7 is `.hivemind/designs/` today, `git ls-files` tracks only `.hivemind/phases/TEMPLATE.md`, and in a temp repo the glob + `!` rule tracks only the template and merging over the ignored on-disk copy succeeds. `structure.map` already allows `.hivemind/designs/<file>`. Task 6 ordered first; Task 4 skips deleting commits (`git rev-parse <sha>:<path>` failure). |
| B3 ahead-of-upstream | **Holds with S5.** Verified in a temp repo: `git pull --ff-only` on an ahead branch prints "Already up to date" and exits 0; `git ls-remote` + `merge-base --is-ancestor` classify ahead correctly; `@{u}` resolves. Write-mode ahead → already-current then stage B is pinned. |
| S1–S10 | Confirmed applied in text (task 4 depends on 1,2,3; optional-lock suppression and `.git/index` hashing; harness entry/exit table; README exclusion; `syncLocalFluid` return shape; D3 reading; bee-handoff target + skill lifecycle; blob-hash history walk with shallow detection; empty/selection states and in-process seam; ADR-routing migration named; fixture-building note). New residuals from these areas are S1–S7 above. |

## 5. Dimension summary

| Dimension | Result |
|---|---|
| Accuracy | B1 (suite command), S1, S2, S3, S5, S6, S7. Code-anchor claims verified: `scaffoldReport` pre-flight/template/role-copy steps, `cmdInit` settings logic, `MANAGED_BLOCK`, `machineStoreReport`, `designNew` reading `REPO_ROOT/.hivemind/designs/TEMPLATE.md` (`bin/bee.js:3178`), `syncLocalFluid` + its single caller `phaseSuiteGate`, `worktreeCreate`, `TEMPLATE_GLOSSARY_SEED` role line, `scripts/design.sh` lines 110/368 (tell users to copy `TEMPLATE.md`), handoff/pickup skill role-file wording. |
| External reality | B1 (structure-check usage, run). Git behaviors verified empirically on git 2.47.3: ignore negation under a glob, merge over ignored file, `pull --ff-only` ahead, `ls-remote`, ancestry test. S5 (unfetched-remote classification). |
| Sandbox-run | Not applicable — no verbatim blocks; limitation recorded in §1. Spawned/in-process test feasibility judged on paper and against `bee verify --check` output; S4 (unexported helper), S5 (fixture fetch). |
| Ephemeral prose | Script clean. Plan prose carries dated dogfood specifics appropriate to a plan; Task 7/8 edits to durable docs must stay generic (AGENTS behavior-document rule) — re-check at Task 7 review. No finding. |
| Determinism/AXI | Every deterministic step (classification, history match, registry merge, exit table, empty states, counts-first) is assigned to the CLI; judgment kept for review-required and the keeper's override choice. S4/S5/S6 are small pinning gaps; nothing claims script ownership it does not deliver. |
| No-globals boundary | **Pass.** Gates and lifecycle use `bee verify`, `bee task show`, `bee phase close`, bee-skill-write/-tester/-review, and repo scripts/tests — no global skill or global rules file. |

## 6. Unverified gaps (honest limits)

- No write-mode `bee init`/`bee update` run, no git mutation against the live repo; `git pull --ff-only` etc. verified only in disposable temp repos.
- The not-yet-written tests were judged for feasibility, not run; `--run` was run but the sandbox is empty by construction.
- Live-consumer classification of all seven candidates relies on r1's history walk plus my `cmp` of the current copies (three roles differ from central, two identical); I did not re-walk the historical matches.
- Whether `bee phase close` handles an already-merged phase branch as the plan describes rests on the recorded P9 precedent (`project-orchestrator.md` session notes), not on a fresh run.

## 7. Verdict

**FAIL.** Blocking: **B1** — the `structure-check.sh` call without a root argument makes the declared suite and Task 8's check exit 2 (and would fail the phase-close gate). A one-line fix; after it, address or waive S1–S7 (waiver one line beside the finding) and dispatch a fresh re-review over the fixed text. r1's B1–B3 need no further work.

## Planner disposition before r3

- **B1 — FIXED:** suite, task-8 check, and task-8 step now call `scripts/structure-check.sh .`.
- **S1 — FIXED:** D17/task 6 hydrate untracked ignored contents under plain `dir/*` rules, skip negations, and never overwrite tracked templates; tests pin the behavior.
- **S2 — FIXED:** tasks 1/6/7 Files lines and task 6's executable check now match their targets.
- **S3 — FIXED:** task 6 names the phase-spine Node executable for every later worktree creation, with manual hydration only as disclosed recovery.
- **S4 — FIXED:** task 5 exports `updateMachineRegistryEntry(dir, repo, commit, date)` for the in-process stale-snapshot test.
- **S5 — FIXED:** the behind fixture fetches first; unfetched-remote and unreachable-remote output/exit are pinned separately.
- **S6 — FIXED:** ordinary drift now instructs `run bee update` and has a machine-test assertion.
- **S7 — FIXED:** dogfood requires clean harness main, names the seven expected candidates subject to live check, and pins the two exact power-planner ADR-routing markers.

No should-fix finding is waived. The no-verbatim-block sandbox limitation remains recorded above.

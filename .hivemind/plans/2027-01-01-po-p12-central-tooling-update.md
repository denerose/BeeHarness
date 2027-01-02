# Plan: P12 central tooling and bee update

**Date:** 2027-01-01
**Design doc:** `.hivemind/designs/2027-01-01-pp-bee-update.md`, plus keeper kickoff rulings D1–D7 on the P12 phase row
**Validation level:** phase — git updates, cross-repo deletion, machine registration, and applied-version writes need spawned integration evidence and a live dogfood
**Detail:** mixed — exact file targets, behavior contracts, function boundaries, and pinned test cases; implementers inspect the named current functions and choose the code that satisfies them. No verbatim implementation blocks are supplied. The plan-review sandbox `--run` is therefore not meaningful and requires a recorded waiver; every task instead has spawned or in-process test contracts run by `bee verify`.
**Reviewed:** bee-plan-review passed 2027-01-01 (r3, 0 blocking; S1–S4 fixed before dispatch)

<!-- machine
phase: P12
validation: phase
state-source: checkboxes below
targets:
  - .gitignore (modify)
  - .hivemind/designs/TEMPLATE.md (modify)
  - bin/bee.js (modify)
  - scripts/design.sh (modify)
  - tests/bee-role.test.mjs (create)
  - tests/bee-init.test.mjs (modify)
  - tests/bee-machine.test.mjs (modify)
  - tests/bee-update.test.mjs (create)
  - tests/bee-update-integration.test.mjs (create)
  - tests/bee-design.test.mjs (modify)
  - tests/bee-worktree.test.mjs (modify)
  - tests/bee-phase.test.mjs (modify)
  - docs/adoption.md (modify)
  - docs/guidance/how-to-be-a-bee.md (modify)
  - skills/thinking/bee-pickup-handoff/SKILL.md (modify)
  - skills/thinking/bee-handoff/SKILL.md (modify)
checks:
  - id: task-1
    cmd: node --test tests/bee-role.test.mjs tests/bee-design.test.mjs
    expect: exit 0
    files: [.gitignore, .hivemind/designs/TEMPLATE.md, bin/bee.js, tests/bee-role.test.mjs, tests/bee-design.test.mjs]
  - id: task-2
    cmd: node --test tests/bee-init.test.mjs tests/bee-machine.test.mjs tests/bee-adr-routing.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-init.test.mjs, tests/bee-machine.test.mjs]
  - id: task-3
    cmd: node --test tests/bee-update.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-update.test.mjs]
  - id: task-4
    cmd: node --test tests/bee-update.test.mjs tests/bee-update-integration.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-update.test.mjs, tests/bee-update-integration.test.mjs]
  - id: task-5
    cmd: node --test tests/bee-update.test.mjs tests/bee-update-integration.test.mjs tests/bee-machine.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-update.test.mjs, tests/bee-update-integration.test.mjs, tests/bee-machine.test.mjs]
  - id: task-6
    cmd: node --test tests/bee-worktree.test.mjs tests/bee-phase.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-worktree.test.mjs, tests/bee-phase.test.mjs]
  - id: task-7
    cmd: node --test tests/bee-init.test.mjs tests/bee-design.test.mjs tests/bee-adr-routing.test.mjs && grep -q 'bee update' docs/adoption.md && grep -q 'bee role show' docs/guidance/how-to-be-a-bee.md && grep -q 'bee role show' skills/thinking/bee-pickup-handoff/SKILL.md && grep -q 'bee role show' skills/thinking/bee-handoff/SKILL.md
    expect: exit 0
    files: [docs/adoption.md, docs/guidance/how-to-be-a-bee.md, skills/thinking/bee-pickup-handoff/SKILL.md, skills/thinking/bee-handoff/SKILL.md, scripts/design.sh, bin/bee.js, tests/bee-init.test.mjs, tests/bee-design.test.mjs]
  - id: task-8
    cmd: node --test tests/*.test.mjs && scripts/structure-check.sh .
    expect: exit 0
    files: [tests/bee-role.test.mjs, tests/bee-update.test.mjs, tests/bee-update-integration.test.mjs, tests/bee-worktree.test.mjs]
suite: node --test tests/*.test.mjs && scripts/structure-check.sh .
task-6: implemented 2027-01-02T13:10:19+11:00 by project-orchestrator
task-6: verified 2027-01-02T13:10:38+11:00 by project-orchestrator
task-6: reviewed 2027-01-02T13:19:02+11:00 by project-orchestrator
task-6: done 2027-01-02T13:19:02+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task6-verify-r1.md
task-1: implemented 2027-01-02T13:33:29+11:00 by project-orchestrator
task-1: verified 2027-01-02T13:33:39+11:00 by project-orchestrator
task-1: reviewed 2027-01-02T13:42:17+11:00 by project-orchestrator
task-1: done 2027-01-02T13:42:17+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task1-verify-r1.md
task-2: implemented 2027-01-02T13:56:01+11:00 by project-orchestrator
task-2: verified 2027-01-02T13:56:02+11:00 by project-orchestrator
task-2: reviewed 2027-01-02T14:01:50+11:00 by project-orchestrator
task-2: done 2027-01-02T14:01:50+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task2-verify-r1.md
task-3: implemented 2027-01-02T14:17:02+11:00 by project-orchestrator
task-3: verified 2027-01-02T14:17:05+11:00 by project-orchestrator
task-3: reviewed 2027-01-02T14:26:08+11:00 by project-orchestrator
task-3: done 2027-01-02T14:26:08+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task3-verify-r2.md
task-4: implemented 2027-01-02T14:46:12+11:00 by project-orchestrator
task-4: verified 2027-01-02T14:46:24+11:00 by project-orchestrator
task-4: reviewed 2027-01-02T15:21:23+11:00 by project-orchestrator
task-4: done 2027-01-02T15:21:23+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task4-verify-r2.md
task-5: implemented 2027-01-02T15:37:16+11:00 by project-orchestrator
task-5: verified 2027-01-02T15:37:22+11:00 by project-orchestrator
task-5: reviewed 2027-01-02T15:47:13+11:00 by project-orchestrator
task-5: done 2027-01-02T15:47:13+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task5-verify-r1.md
task-7: implemented 2027-01-02T15:55:45+11:00 by project-orchestrator
task-7: verified 2027-01-02T15:55:54+11:00 by project-orchestrator
task-7: reviewed 2027-01-02T16:32:59+11:00 by project-orchestrator
task-7: done 2027-01-02T16:32:59+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task7-verify-r2.md
task-8: implemented 2027-01-02T16:38:07+11:00 by project-orchestrator
task-8: verified 2027-01-02T16:38:13+11:00 by project-orchestrator
task-8: reviewed 2027-01-02T16:45:38+11:00 by project-orchestrator
task-8: done 2027-01-02T16:45:38+11:00 by project-orchestrator record: .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task8-verify-r1.md
-->

## Plan decisions and execution seams

- **D8 — detail level:** use behavior specs for `bin/bee.js`, following the P9 precedent; exact assertions and fixtures pin the contracts without embedding a second implementation in the plan.
- **D9 — helper boundaries:** central role/template resolution is one shared helper family; settings refresh is shared by `init` and `update`; consumer classification is separate from consumer writes so `--check` and write mode cannot diverge.
- **D10 — live dogfood:** after tasks 1–8 merge into main but before the normal phase-close command completes, run the real `bee update` against the registered consumer. A phase-branch executable cannot pass the design's main-harness guard, so the live run belongs in the post-merge/pre-close tail, not in a task worktree.
- **D11 — historical matching:** implement the keeper's D3 amendment exactly. Current or historical central-content equality is sufficient for deletion. Do not restore the draft's consumer-provenance condition. Unmatched files remain untouched and produce `review-required`.
- **D12 — remote inspection:** use a read-only remote query such as `git ls-remote` for `--check`; never fetch. Write mode uses `git pull --ff-only` only after the main-branch, upstream, main-checkout, and clean-tree guards pass.
- **D13 — unapplied registration:** when init encounters a legacy consumer with no registry entry, it writes `commit -` as an explicit unapplied marker. Update treats that entry as needing migration and advances it only after success. This preserves registered-only update scope without making fresh-machine legacy consumers unreachable.
- **D14 — tracked design template:** change the designs ignore rule to ignore contents except `.hivemind/designs/TEMPLATE.md`; force-add that one template so central design creation and migration work in clones and pull-delivered checkouts. Other design docs remain local-fluid.
- **D15 — upstream relationship:** distinguish ahead, behind, diverged, and unknown. Ahead yields an exact consumer plan with an unpushed-commit note; behind yields `would-pull`; diverged refuses; an unavailable remote object defers the post-pull plan.
- **D16 — history matching:** compare blob hashes, skip commits where the path is absent, detect shallow history explicitly, and do not use `--follow`; pre-rename copies intentionally remain `review-required` in P12.
- **D17 — glob hydration:** `syncLocalFluid` treats a plain `dir/*` ignore pattern as a directory of ignored local-fluid files and copies only untracked ignored contents, skipping negation lines. The tracked design template rides git; other design docs still hydrate.
- **IN-004:** before calling task 8 last, run `bee task show .hivemind/plans/2027-01-01-po-p12-central-tooling-update.md` and account for all eight tasks.
- **IN-005:** any later task that moves a file named in this header updates the corresponding `targets`, `files`, and check commands in the same task.
- **IN-006:** close-inventory metadata uses `#` comments, not bare key:value lines.
- **IN-008:** dispatches into `bin/bee.js` name the function regions in this plan; workers do not begin with a whole-file cold scan.
- **IN-022:** an empty reviewer or tester response is failed evidence, never a pass. Retry through another path or disclose the missing evidence at keeper sign-off.

## Task 1: Central role and template resolution

**Files:** modify `.gitignore`, `.hivemind/designs/TEMPLATE.md`, `bin/bee.js`; create `tests/bee-role.test.mjs`; modify `tests/bee-design.test.mjs`
**Depends on:** task 6 (worktree hydration must be available before template-dependent dispatches)
**Provides:** `readConsumerOverrides(repoRoot)`, `centralRolePath(name)`, `resolveRole(name, repoRoot)`, `resolveTemplate(kind, repoRoot)`, `legacyCentralCopyPaths(repoRoot)` (exact helper names may be adjusted only while preserving one shared resolution path); `bee role list|show|path`; design-template override support

- [x] Change `.gitignore` from ignoring the whole `.hivemind/designs/` directory to ignoring its contents except `.hivemind/designs/TEMPLATE.md`; force-add the template unchanged in this task's commit so its current-central blob remains stable. Keep every other design document local-fluid. This makes the central template available in fresh clones, spawned fixtures, pull-delivered checkouts, and task worktrees.
- [x] Add a small config reader for `.hivemind/config.toon` that recognizes optional `role-overrides :: <name> [ · <name> …]` and `template-overrides :: design [ · phases]` while preserving the existing `level` and `gates` fields. Unknown or malformed override entries fail with a path-specific structured error rather than being ignored.
- [x] Resolve central roles from `REPO_ROOT/roles/<name>.md`, excluding `README.md` from role names and available-name lists. Keep `roles/README.md` only as a legacy migration candidate. A central name uses an explicit local override only when listed in the caller repo's config; a noncentral name may resolve to the caller repo's `roles/<name>.md`; an unlisted leftover copy never shadows central. Reject path separators, `..`, and unknown names; unknown-name errors list available central and project-specific names.
- [x] Add `ROLE_USAGE` and `cmdRole`, and dispatch `role` from `run`. `bee role` defaults to list. `list` prints a count first, then one line per role with name, absolute source path, and `central`, `project`, or `override`; `show` writes only the selected Markdown to stdout; `path` writes only its absolute path. `help` exits 0, misuse exits 1 with usage, and central lookup works outside any consumer repo.
- [x] Add shared template resolution for `design` and `phases`: central `.hivemind/designs/TEMPLATE.md` and `.hivemind/phases/TEMPLATE.md` by default, explicit same-path consumer overrides only when configured. Change `designNew` to use it. Preserve its title, date, overwrite, and `BEE_DESIGN_DIR` behavior.
- [x] Add one shared candidate enumerator for later migration: central `roles/*.md`, legacy `roles/README.md`, and the two generic template paths that exist in the consumer. Explicitly overridden paths are excluded; project-specific role names are excluded.
- [x] In `tests/bee-role.test.mjs`, pin central list/show/path from a nonrepo cwd, project-specific roles, explicit overrides, unlisted-copy nonshadowing, unknown-name available lists, invalid names, README exclusion, a definitive `0 roles` empty central-directory fixture, and help/misuse. Add a clone/fixture assertion that the central design template exists without local-fluid hydration. Use temp consumer repos and never write the live config or roles.
- [x] Extend `tests/bee-design.test.mjs` with central-template use in a consumer with no copied template and an explicit design-template override. Pin `scripts/design.sh` changes to task 7, not this task.
- [x] Run `node --test tests/bee-role.test.mjs tests/bee-design.test.mjs` — all pass.
- [x] Commit: `add central role and template resolution`

## Task 2: Stop copying central files and refresh init semantics

**Files:** modify `bin/bee.js`, `tests/bee-init.test.mjs`, `tests/bee-machine.test.mjs`
**Depends on:** task 1
**Provides:** copy-free `bee init`; shared `refreshSkillsRegistration(settingsPath, check)`; managed-block text with role/update pointers; init registry behavior that cannot mark a legacy consumer current

- [x] In `scaffoldReport`, remove the preflight requirement for central role files, the two template-copy steps, and the role-copy loop. Continue creating the project phase list from the resolved central phase template, all project state directories/stores, docs, config, gitignore, and managed block. New consumers receive no central role files, no `roles/README.md`, and no generic `TEMPLATE.md` copies.
- [x] Extract the settings read/prune/register logic from `cmdInit` into a shared helper returning `{code,out,err}` and a changed-state indicator. Both init and later update must use it. Preserve the existing live/dead entry behavior, tilde rendering, parse failures, and check-mode exit semantics for init.
- [x] Extend `MANAGED_BLOCK` with `bee role list`, `bee role show <name>`, and `bee update` pointers and change its regeneration comment to name `bee init` and `bee update`. Continue replacing only fenced bytes.
- [x] Change registry comments/help/output to define commit as **last harness version successfully applied**, with `commit -` explicitly meaning **unapplied**. Replace the generic `DRIFTED (pull + bee init to re-register)` hint with `DRIFTED — run bee update`; pin it in `tests/bee-machine.test.mjs`. A genuinely new copy-free registration records the running harness HEAD. On an existing registered consumer, plain re-init leaves the applied commit unchanged. If task 1's candidate enumerator finds legacy central copies, init reports `bee update required` and does not advance an existing applied commit; with no prior entry it registers the repo as `commit -` so update can reach it. It never deletes or classifies overrides itself. Drift output for the marker says `unapplied — bee update required`, never `in sync` or `DRIFTED`.
- [x] Keep harness-repo registration/scaffold skip behavior. The harness registry entry may advance on init because it is not a consumer and has no legacy migration.
- [x] Update init tests: replace expectations for copied roles/templates with explicit absence assertions; pin phase-list creation, config/state survival, no reseeding, managed-block outside-byte preservation, and managed-block update. Pin fresh registration, unchanged existing applied commit, legacy-copy registration as unapplied, update reachability of that entry, and harness exception in machine tests.
- [x] Run `node --test tests/bee-init.test.mjs tests/bee-machine.test.mjs tests/bee-adr-routing.test.mjs` — all pass.
- [x] Commit: `stop copying central tooling on init`

## Task 3: Build update stage A and strict check mode

**Files:** modify `bin/bee.js`; create `tests/bee-update.test.mjs`
**Depends on:** task 2
**Provides:** `UPDATE_USAGE`, `cmdUpdate`, harness safety guards, one-shot re-exec guard, read-only upstream comparison, stage-B internal entry point

- [x] Add `bee update [--check] [--repo <path>] [--settings <path>] [--machine <dir>]` to global usage and dispatch. Parse with the existing `flags` helper; unknown flags and extra positionals return usage errors. `--repo` selection may be validated in this task but full orchestration lands in task 5.
- [x] Resolve the harness from `REPO_ROOT`, not cwd. Require `git rev-parse --show-toplevel` to equal `REPO_ROOT`, current branch `main`, a configured upstream, and a clean worktree including untracked files. Linked worktrees and detached HEAD refuse before settings, registry, consumer, or ref writes.
- [x] Implement `--check` without any filesystem, index, settings, registry, consumer, or git-ref writes. Run every inspection git call with `GIT_OPTIONAL_LOCKS=0` and use `git --no-optional-locks status --porcelain --untracked-files=all`; this specifically prevents index-stat refresh writes. Compare HEAD with the configured upstream using read-only `git ls-remote`. Equal or upstream-is-ancestor-of-HEAD means exact consumer inspection; ahead also reports the count of local unpushed commits. Behind means `would-pull` plus the post-pull-plan-deferred line; diverged refuses with an ff-only preview; a remote SHA unavailable locally defers because ancestry cannot be known. Pending updates alone do not fail; known unsafe or unresolvable states do.
- [x] Implement write stage A as `git pull --ff-only`; on failure stop before stage B. On success spawn `process.execPath` with the updated `REPO_ROOT/bin/bee.js`, the original update flags, and a private one-shot environment guard. Forward child stdout/stderr and exit status. The guarded invocation skips stage A and calls stage B exactly once; never allow recursive pulls.
- [x] Build spawned fixtures by copying the working `bin/`, `roles/`, `skills/`, tracked templates, and other required runtime files into a temp harness repo, committing them, and pushing to a local bare remote; do not assume a plain clone carries uncommitted implementation. Add a second upstream commit changing a visible marker to prove updated-code execution. Pin fast-forward update, already-current, ahead-of-upstream (exact plan plus unpushed note; write pull reports already-current and still runs stage B), behind, dirty tree, untracked tree, detached HEAD, linked worktree, missing upstream, diverged/non-fast-forward refusal, one re-exec only, and updated-code execution. Prove failed pulls leave settings, registry, consumer files, index, and refs byte-for-byte unchanged.
- [x] Pin check-mode zero writes by hashing the complete temp harness including `.git/index`, consumer, settings, and machine trees before and after. Pin equal, ahead, behind, diverged, and unknown-ancestry wording. The behind fixture fetches the advanced remote SHA locally before inspection so ancestry is provable; a separate unfetched-remote fixture pins deferred/unknown wording. An unreachable remote produces a structured nonzero error naming the upstream and failed read-only query. Do not use the live registry or live harness as a fixture.
- [x] Run `node --test tests/bee-update.test.mjs` — all pass.
- [x] Commit: `add safe central update stage`

> Review r1 should-fix (stray stage-B guard could bypass `--check`)
> fixed at 7826ec0; confirmation re-review waived — the fix is the
> reviewer's own suggested change applied near-verbatim, and the
> fix-round verify r2 replicates the reviewer's probe as a test.

## Task 4: Classify and migrate consumer copies

**Files:** modify `bin/bee.js`; create `tests/bee-update-integration.test.mjs`; modify `tests/bee-update.test.mjs`
**Depends on:** tasks 1, 2, and 3
**Provides:** pure consumer inspection/classification, ordered migration registry, current/historical content matcher, managed-block refresh integration

- [x] Implement an ordered migration registry. Each entry has a introducing version/commit label, an applicability detector, a read-only classifier, and an idempotent applier. Detection inspects actual files rather than trusting the old applied commit. Register the legacy-central-copy migration and managed-block refresh as the first entries; keep central-only edits migration-free.
- [x] For each task-1 candidate not explicitly overridden, compare its `git hash-object --no-filters <consumer-file>` blob with the current central blob. If unequal, walk `git log --full-history --format=%H main -- <central-relative-path>` and compare `git rev-parse <sha>:<path>` blobs. Skip deleting commits where the path is absent. Current or historical blob equality classifies safe removal; no match classifies `review-required`. Do not use `--follow`: pre-rename copies intentionally review in P12. If `git rev-parse --is-shallow-repository` reports true, name shallow central history as the review cause rather than calling the file unmatched.
- [x] Apply safe removals without committing or pushing. Explicit overrides and project-specific files remain byte-untouched and are named in reports. Unmatched files remain byte-untouched. Do not initialize missing `.hivemind` state.
- [x] Refresh the managed block through task 2's shared renderer. Corrupt fences produce the existing fix-by-hand error and no AGENTS write. Dirtiness means any output from `git --no-optional-locks status --porcelain --untracked-files=all`, including untracked-only files. A dirty consumer with no pending changes may report `current`; a dirty consumer with pending removals or managed-block changes becomes `blocked-dirty` with no consumer writes. Pin untracked-only-dirty plus pending removals in an integration test.
- [x] Produce exactly one final classification per inspected consumer: `current`, `updated`, `would-update`, `review-required`, `blocked-dirty`, `missing`, or `failed`. Include repo path, applied and central commits where available, and affected paths for review/failure. Keep classification separate from application so check mode reports `would-update` without writes.
- [x] Add spawned integration tests for current central copies, historical central copies without consumer-history proof (D3), unmatched copies, explicit overrides, project-specific roles, shallow/missing history, dirty-no-pending, dirty-pending, corrupt fences, idempotent second runs, no commits/pushes, and write containment. Assert unmatched and override bytes explicitly.
- [x] Run `node --test tests/bee-update.test.mjs tests/bee-update-integration.test.mjs` — all pass.
- [x] Commit: `add safe consumer tooling migration`

> Review r1 should-fix (string-only harness-entry skip could let a
> differently-spelled registry entry migrate the harness itself)
> fixed at c3d2fec; confirmation re-review waived — the fix is the
> reviewer's own suggested change applied near-verbatim, and the
> fix-round verify r2 replicates the reviewer's probe as a test.

## Task 5: Orchestrate registry updates and partial failure

**Files:** modify `bin/bee.js`, `tests/bee-update.test.mjs`, `tests/bee-update-integration.test.mjs`, `tests/bee-machine.test.mjs`
**Depends on:** tasks 3 and 4
**Provides:** complete stage B, all-registry and single-repo selection, exported `updateMachineRegistryEntry(dir, repo, commit, date)` fresh-read mutation helper for the deterministic test seam, final summaries and exit statuses

- [x] Refresh Pi settings with task 2's helper before consumer iteration. Classify the harness registry entry itself as `current` when already at HEAD or `updated` after advancing its applied commit to the new HEAD; it receives no consumer migration or managed block. Treat an unapplied `commit -` consumer as needing inspection/migration, never current by virtue of registration. Read selected repos from the machine registry; with no `--repo`, process all entries. With `--repo`, resolve its main worktree and require an exact registry entry; reject an unregistered path or linked-worktree selection without touching other repos.
- [x] Skip consumer migration for the harness registry entry while still reporting its state. For consumers, call task 4's inspector/applier and continue after independent `missing`, `failed`, `blocked-dirty`, or `review-required` results. Never silently unregister a missing path.
- [x] Advance a consumer's applied commit to new harness HEAD only after all its changes complete without unresolved files. On unexpected write failure, stop that consumer, name paths already changed, leave its applied commit unchanged, and continue others.
- [x] Pin the harness-level check exit rows too: equal, ahead, and behind/`would-pull` defer to consumer-driven exit status; unknown ancestry exits 0 with the deferred-plan line because no unsafe state is known; diverged and unreachable remote exit nonzero.
- [x] Add and export `updateMachineRegistryEntry(dir, repo, commit, date)`; it re-reads `registry.toon` immediately before merging one repo result and writing it. Do not carry an all-run snapshot into later writes. Preserve concurrent unrelated registrations and entry order where practical.
- [x] Print one final line per selected repo and a counts-first summary. Pin the exit table: write mode succeeds only when every selected entry is `current` or `updated`; check succeeds for `current` and `would-update`, while `review-required`, `blocked-dirty`, `missing`, and `failed` are known blockers and exit nonzero in both modes. Zero registry entries prints `0 registered repos · nothing to update` and exits 0; `--repo` with no matching entry is a structured usage/selection error, not an empty success. Include one next-step line naming review/failure counts or `bee update --check`, without claiming running agents reloaded anything.
- [x] Add integration tests for all-registry scope, single-repo and unapplied-marker scope, unregistered and linked-worktree selection, missing path retention, independent failures, no version advance on failure/review/dirty, version advance only on success, harness-entry current/updated behavior, empty registry, unmatched `--repo`, summary counts, and every exit-table row. Prove fresh-read registry merging with a deterministic in-process call: retain a stale snapshot, insert an unrelated entry into the real temp store, invoke the mutation helper, and assert the unrelated entry survives. Keep full CLI selection/write-containment tests spawned. Use only temp registries/settings/consumers.
- [x] Run `node --test tests/bee-update.test.mjs tests/bee-update-integration.test.mjs tests/bee-machine.test.mjs` — all pass.
- [x] Commit: `orchestrate applied versions across consumers`

## Task 6: Hydrate local-fluid files into task worktrees

**Files:** modify `bin/bee.js`, `tests/bee-worktree.test.mjs`, `tests/bee-phase.test.mjs`
**Depends on:** nothing; dispatch first so later template-dependent work inherits hydration
**Provides:** `bee worktree create` hydration using the same plain-path best-effort rule as `syncLocalFluid`

- [x] Modify `syncLocalFluid` to return `{copied, skipped}` relative-path lists while remaining void-compatible with the existing phase-suite caller. For a plain `dir/*` ignore line, enumerate only untracked ignored files beneath that source directory with `git ls-files --others --ignored --exclude-standard -- <dir>` and copy their relative paths. Skip any path tracked in the destination branch tree even when the source root holds an untracked ignored copy; never overwrite the destination's tracked design template. Skip negation lines without treating them as paths. After a successful `git worktree add`, call it with the common-dir main repo root, newly created task branch, and new worktree. Source files intentionally come from that root disk even when create runs from a phase worktree; the new task branch supplies `.gitignore`.
- [x] Preserve stdout as the worktree path alone. Report the returned copied relative paths and deliberately skipped glob/absent/unreadable paths on stderr, followed by the existing cd hint. Copy failure remains best-effort and must not delete the successfully created worktree. Pin phaseSuiteGate's existing best-effort behavior in `tests/bee-phase.test.mjs`.
- [x] Extend worktree tests with a branch-ignored plain file and plain directory present only on the source disk, a `dir/*` local-fluid directory whose untracked contents are copied, and the P12-specific split case: the source root holds an untracked ignored template while the new task branch tracks different template bytes. Assert the destination retains the branch bytes and `git ls-files --error-unmatch` still identifies it as tracked. Also pin negation-line skipping, an unrelated glob-ignored path that is not copied, and an absent path that is skipped. Assert contents, reporting, stdout contract, and a suite-relevant template example. Clean all extra worktrees.
- [x] Run `node --test tests/bee-worktree.test.mjs tests/bee-phase.test.mjs` — all pass. After this task merges into the phase spine, create every later task worktree from the phase spine with `node /home/saphron/BeeHarness-phase3/bin/bee.js worktree create <phase>-<slug>`; do not use the older main-checkout CLI. Manual hydration is only a disclosed recovery fallback.
- [x] Commit: `hydrate local fluid files into worktrees`

## Task 7: Update central-access documentation and guidance

**Files:** modify `docs/adoption.md`, `docs/guidance/how-to-be-a-bee.md`, `skills/thinking/bee-pickup-handoff/SKILL.md`, `skills/thinking/bee-handoff/SKILL.md`, `scripts/design.sh`, `bin/bee.js`, `tests/bee-init.test.mjs`, `tests/bee-design.test.mjs`
**Depends on:** tasks 1, 2, and 5
**Provides:** user-facing central ownership/update instructions and no consumer-local-role assumption in shipped guidance

- [x] Rewrite adoption prerequisites and update instructions around `bee update [--check] [--repo]`. Document central roles/templates, explicit overrides, no copies for new repos, last-successfully-applied registry semantics, review-required choices, and no automatic consumer commits or agent-context reloads. Keep project/machine/harness state ownership distinct.
- [x] Change how-to-be-a-bee's role pointer to `bee role list` and `bee role show <name>`. Change both handoff skills' role-law reading/boot instructions to resolve role text through `bee role show` or `bee role path` rather than assuming a consumer copy; retain repo-local law paths for the harness's own AGENTS and glossary. Run the bee-native skill lifecycle for both edited skills: bee-skill-write for the revision, cold bee-skill-tester comprehension, and bee-skill-review with every dimension blocking. Empty responses are failed evidence under IN-022.
- [x] Change `scripts/design.sh` empty-design and wrong-location guidance so it does not tell new consumers to copy a now-absent local TEMPLATE. Point to `bee design new` and the resolved template through the CLI surface. Keep machine-block behavior unchanged.
- [x] Update the seeded glossary role text in `TEMPLATE_GLOSSARY_SEED` to name `bee role list/show` rather than copied consumer roles. Update the CLI header/global help and init help to include role/update and copy-free behavior. Do not rewrite the harness's working `skills/GLOSSARY.md` merely to mirror the seed.
- [x] Add or adjust deterministic assertions for managed-block pointers, seed role text, design guidance, and docs links. Search the named shipped surfaces for stale consumer-copy/update instructions and correct every hit within this task's targets; do not change central README descriptions of the harness's own `roles/` directory.
- [x] Run `node --test tests/bee-init.test.mjs tests/bee-design.test.mjs tests/bee-adr-routing.test.mjs && grep -q 'bee update' docs/adoption.md && grep -q 'bee role show' docs/guidance/how-to-be-a-bee.md && grep -q 'bee role show' skills/thinking/bee-pickup-handoff/SKILL.md && grep -q 'bee role show' skills/thinking/bee-handoff/SKILL.md` — all pass; attach both skills' cold-test and skill-review evidence to task 7's review record.
- [x] Commit: `document central tooling and update workflow`

## Task 8: Full acceptance battery and dogfood preparation

**Files:** modify `tests/bee-role.test.mjs`, `tests/bee-update.test.mjs`, `tests/bee-update-integration.test.mjs`, `tests/bee-worktree.test.mjs` only where acceptance gaps remain
**Depends on:** tasks 1–7
**Provides:** executable evidence for every design acceptance behavior and a bounded live-dogfood procedure

- [x] Cross-check the design's ten acceptance bullets against the tests, reading §4 and acceptance bullet 5 as amended by keeper D3 on the P12 row: historical central-content match requires no consumer provenance. Add only missing coverage; do not weaken any other assertion to make the suite pass. Confirm spawned tests prove consumer writes are confined to the selected consumer, settings, and registry, and harness changes occur only through the requested fast-forward pull.
- [x] Run `bee task show .hivemind/plans/2027-01-01-po-p12-central-tooling-update.md` before calling this the last task; reconcile any undispatched or unfinished task before continuing (IN-004).
- [x] Run `node --test tests/*.test.mjs && scripts/structure-check.sh .` — full suite and structure check pass.
- [x] Prepare the live dogfood as a phase-close-tail operation: after tasks 1–8 reach main, commit all tracked harness state and verify `git --no-optional-locks status --porcelain --untracked-files=all` is empty so stage A does not refuse for incidental state. Then run `bee update --check --repo /home/saphron/farm-sanctuary-sim`, inspect every reported path, and run `bee update --repo /home/saphron/farm-sanctuary-sim`. Local main ahead of upstream must yield exact classifications plus an unpushed note, not `would-pull`. Run all dogfood commands from the main checkout as `node bin/bee.js update …` because bare `bee` is not on this shell's PATH. If the selected consumer reports `blocked-dirty`, stop before write mode and ask the keeper to have its owner commit or stash the consumer's in-flight work; never clean, stash, or commit it from the harness side. The live command may delete current/historical central copies under D3 but must not commit or push the consumer. Disclose that write mode updates the real `~/.pi/agent/settings.json` and `~/.bee/registry.toon` for harness and selected consumer. Any `review-required` path goes to the keeper with the remove-vs-override choice; no guessing.
- [x] Record the live classifications, applied commit, deleted paths, remaining overrides/review paths, and the consumer's clean/dirty state in the phase-close decision evidence. This is the deferred ADR-routing consumer-role migration: expect the seven legacy candidates (`keeper-secretary.md`, `power-planner.md`, `project-orchestrator.md`, `task-orc.md`, `roles/README.md`, and both generic templates) to be classified for removal under current/historical matching, subject to the live check. From the consumer cwd, prove `bee role show power-planner`, `bee role show project-orchestrator`, and `bee role path keeper-secretary` resolve centrally; grep the power-planner output for the exact ADR-routing markers `Land keeper decisions in the document they change` and `rare hard-to-reverse call`. Do not run all-registry write mode against the live machine during this first dogfood.
- [x] Commit: `complete central update acceptance coverage`

## Phase exit

- All eight tasks are `done` through `bee task move`, with verify and review records. The full suite and structure check pass on the integrated phase tree.
- The keeper reviews the decision inventory, including D3's deliberate loosening, any implementation deviations, and any live-consumer `review-required` choices.
- Merge tasks 1–8 into main, run the bounded live consumer dogfood described in task 8, and record its evidence before the mechanical close. This pre-merge is required because the new command correctly refuses to stage-A update from a phase worktree; disclose that the close is operating on an already-merged tree, as in the P9 self-hosted close.
- Run `bee phase close 12` from main so row flip, design stamp, and push complete mechanically. The design reaches `implemented` only after the live dogfood and close succeed.
- P10 and P11 remain queued behind P12. No all-registry live write, consumer commit/push, or running-agent reload claim is part of completion.

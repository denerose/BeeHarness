# Review: P12 Task 7 — Update central-access documentation and guidance

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer, bee-review r1 dispatch (fresh context)
**Plan section:** .hivemind/plans/2027-01-01-po-p12-central-tooling-update.md — Task 7
**Verify record:** .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task7-verify-r1.md (read before review; verdict PASS, task-7, checks-run 1)
**Scope:** `git diff 8938692..12493aa` — docs/adoption.md, docs/guidance/how-to-be-a-bee.md, skills/thinking/bee-pickup-handoff/SKILL.md, skills/thinking/bee-handoff/SKILL.md, scripts/design.sh, bin/bee.js, tests/bee-init.test.mjs, tests/bee-design.test.mjs. Tasks 1–6 code read as merged context, not review scope.

## First check: claim vs record — PASS

- The three implementation commits exist on task/12-docs-central-tooling with
  `Role: project-orchestrator` trailers (06e9071 `document central tooling and
  update workflow`, 3704dd4 comprehension fixes, 12493aa review-fix) and touch
  exactly the eight contract files across them — verified with
  `git log`/`git diff --stat 8938692..12493aa`.
- Task-7 machine state (`implemented`, `verified`) is backed by those commits
  and the on-disk verify record; body checkboxes for task 7 are still open,
  matching a not-yet-reviewed state. Tasks 1–6 checked boxes all have their
  verify and review records in the logbook (confirmed against `git ls-files`).
- Both skill-lifecycle evidence files exist and are committed at 05163c1
  (`record task 7 skill lifecycle evidence`) — verified.
- The task-7 check contract re-run independently by this reviewer:
  `node --test tests/bee-init.test.mjs tests/bee-design.test.mjs
  tests/bee-adr-routing.test.mjs` → 40/40 pass; all four header greps pass.
  Working tree left as found (only the loop's own plan-state edit and the
  untracked verify record; nothing stashed or restored).

## Verdict

**Fix first** — one should-fix finding: the adoption doc's legacy-registration
sentence claims registry behavior that does not exist for the case it
describes; everything else in the task's seven boxes is satisfied and
factually accurate against the shipped code.

## Blocking

None.

## Should fix

- `docs/adoption.md:62–67` — "A repo that already carries copies of central
  roles or templates (adopted before they resolved centrally) registers as
  unapplied — `commit -` in the registry" overgeneralizes. In
  `bin/bee.js` `machineStoreReport` (write paths at bin/bee.js:351–393),
  `commit -` is written only when there is **no prior registry entry**;
  an already-registered consumer that carries legacy copies keeps its old
  applied commit untouched and init only reports "legacy central copies (N) —
  bee update required". The doc's own parenthetical ("adopted before they
  resolved centrally") names exactly the repos that *do* have prior entries,
  so a consumer owner who re-runs init and inspects the registry will not see
  the `commit -` the doc promised. No operational harm — update classifies by
  inspecting files, not the applied commit, so migration reaches both shapes —
  but the doc claims behavior that doesn't exist for the described case.
  Suggested fix: "A repo not yet in the registry that already carries copies
  … registers as unapplied (`commit -`); an already-registered one keeps its
  old applied commit and init reports `bee update required` — either way
  `bee update` reaches it."

## Notes

- `docs/adoption.md:133` — "`bee init` never advances it" is a blanket claim
  with one in-code exception: the harness repo's own registry entry may
  advance on init (bin/bee.js:312, :377 — "Harness exception: its entry may
  advance on init"). The doc's audience is consuming repos, for whom the claim
  holds exactly; no action demanded. Optional one-word qualifier
  ("a consumer's applied commit") if the sentence is ever touched for the
  should-fix above.
- Skill-lifecycle gate disposition, for visibility: bee-skill-review r1
  returned FAIL with 3 blocking findings. Finding 1 (circular role source) is
  fixed at 12493aa — verified present in the current text
  (skills/thinking/bee-handoff/SKILL.md:30–31, "the previous handoff's
  working-mode section"). Findings 2+3 (duplication of the CLI-invocation and
  role-resolution rules across the pair) are ruled accept-as-is by the keeper
  with recorded reason ("P13 retires the handoff pair") in the skillreview
  evidence, per that skill's dispute clause. This is a recorded keeper
  disposition, not an open defect; the loop should carry it to sign-off
  visibility, not re-litigate it.
- The plan's box-2 "bee-skill-write for the revision" step has no separate
  artifact; it is evidenced by outcome (skillreview dimensions PASS on front
  matter, structure, and the determinism split). The plan requires attaching
  only the cold-test and skill-review evidence (both attached below), so this
  is complete for the contract, recorded here so the gap isn't rediscovered.
- Test honesty checked: the docs-links tests pin real content (update command
  shape, role list/show, both override syntaxes, `commit -`, the no-commit
  claim) plus an honest negative (`!adoption.includes('re-run \`bee init\`')`);
  the design tests pin the new guidance and assert the absence of
  TEMPLATE-copy instructions. Managed-block pointer assertions live in the
  task-2 tests inside the same contract files (tests/bee-init.test.mjs:331–384),
  satisfying box 5's "managed-block pointers" category.

## Evidence attached (plan task-7 box 6 — skill lifecycle)

- Cold comprehension tests (bee-skill-tester, findings→fixes applied at
  3704dd4): .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task7-skilltest-r1.md
- Skill-review gate (bee-skill-review r1: 3 blocking findings — 1 fixed at
  12493aa; 2+3 keeper-ruled accept-as-is, reason recorded):
  .hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task7-skillreview-r1.md

## Plan-box coverage (what was checked, beyond the findings)

- Box 1 (adoption rewrite): satisfied. Update instructions center on
  `bee update [--check] [--repo]`; central roles/templates, explicit
  overrides, copy-free init, last-successfully-applied semantics,
  review-required choices, no automatic consumer commits or agent reloads all
  documented; the three-tier ownership map is kept distinct. Every behavioral
  claim was verified against code: scaffold list matches `scaffoldReport`
  (no `roles/` scaffolded, phase list from the resolved template);
  machine-store writers are exactly init/update/suggest (`machineDirOf`
  call sites); prerequisites match `updateHarnessGuards` (toplevel ==
  REPO_ROOT, linked-worktree and detached-HEAD refusals, upstream, clean tree
  with untracked); stage B description matches `updateConsumers` +
  `UPDATE_USAGE`; `--repo` semantics, the seven classifications, counts-first
  summary, and ls-remote-never-fetch all match the shipped code. `bee role
  list|show|path` output shapes verified by live read-only runs, including
  central lookup from a non-repo cwd (/tmp).
- Box 2 (role pointers + handoff skills): satisfied. how-to-be-a-bee points
  at `bee role list`/`bee role show <name>` (Wake and Pointers); both handoff
  skills resolve role law through `bee role show`/`bee role path` with the
  off-PATH fallback, and retain repo-local law paths for AGENTS.md and the
  glossary (the harness's own `skills/GLOSSARY.md`). Lifecycle evidence above.
- Box 3 (design.sh guidance): satisfied. Exactly two guidance strings changed
  (scripts/design.sh:110, :368) to point at `bee design new "<title>"` and
  the resolved template; no machine-block logic touched in the diff.
- Box 4 (seed + CLI help): satisfied. `TEMPLATE_GLOSSARY_SEED` role line now
  names `bee role list`/`bee role show`; global usage gained the
  copy-free/update note; init help already carried role/update/copy-free
  text from task 2 (verified present at base 8938692 — no change needed in
  this window). The working `skills/GLOSSARY.md` was not mirrored, per the
  box's own instruction.
- Box 5 (assertions + stale sweep): satisfied. Assertion categories all
  present (see note above); grep sweep of the named surfaces (and the wider
  docs/ + skills/ tree) finds no leftover consumer-copy or
  update-by-re-init instructions; README's `roles/` descriptions untouched,
  as the box requires.
- Boxes 6–7: contract re-run PASS (40/40 + four greps, this reviewer); commit
  message matches `document central tooling and update workflow` at 06e9071.

Role: project-orchestrator

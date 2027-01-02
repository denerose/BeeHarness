# Review: P12 task 2 — stop copying central files and refresh init semantics

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer (bee-loop review gate dispatch)
**Plan section:** /home/saphron/BeeHarness-task-copy-free-init/.hivemind/plans/2027-01-01-po-p12-central-tooling-update.md — Task 2
**Verify record:** /home/saphron/BeeHarness-task-copy-free-init/.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task2-verify-r1.md

## Verdict

Approve — claim-vs-record passes (task-2 boxes unticked, ledger at `verified`, the verify entry exists with verdict PASS in the same machine-header-only format as the task-1/task-6 records), every task-2 box is implemented and pinned by tests, and this review independently re-ran the evidence rather than trusting the relayed claims.

## Blocking

None.

## Should fix

None.

## Notes

- `bin/bee.js:754-775` — `refreshSkillsRegistration` returns a fifth field `fatal` beyond the plan's named `{code,out,err}` + changed-state indicator. Disclosed, and load-bearing: it preserves the original `cmdInit` early return so no machine-store or scaffold writes pass a broken settings store, and it hands task 5's update the same stop signal before consumer iteration. Acceptable contract extension; task 5 should honor `fatal` when it calls the helper.
- `bin/bee.js:798-833` and `bin/bee.js:471,512` — the shared helpers keep the `bee init:` output/err prefix, so `bee update` will emit lines like `bee init: registered …` and `bee init: corrupt managed block …`. Disclosed and pinned by existing tests; cosmetic only. If it reads wrong at update time, task 5 can re-prefix at its call site — not worth a round now.
- `docs/adoption.md:56` — still tells consumers to re-run `bee init` to re-register, behavior this task removed. Out of task 2's file scope and owned by task 7; task 7's check (`grep -q 'bee update' docs/adoption.md`) currently fails against this file, which forces the rewrite, and the phase merges as a unit so the stale text never ships. No action for task 2.
- `bin/bee.js:322,331` — when a registered consumer's applied commit equals HEAD while legacy central copies exist, one init output carries both `in sync` and `legacy central copies (N) — bee update required`. Truthful (applied-version state and leftover-copy state are orthogonal, and the plan prescribes exactly this combination), but a reader must take both lines together. No action demanded.
- `bin/bee.js:712` — INIT_USAGE gained one truthful copy-free sentence and drops `roles/` from the scaffold list, preempting part of task 7's fuller rewrite. Disclosed: the minimal change keeps `bee init help` from describing behavior changed in this very task, and box 4's "help" requirement independently covers the commit-semantics wording. Task 7 still owes the complete pass.

Evidence base this review ran itself: the task-2 contract `node --test tests/bee-init.test.mjs tests/bee-machine.test.mjs tests/bee-adr-routing.test.mjs` (30/30 pass), the full suite `node --test tests/*.test.mjs` (431/431 pass), a temp-dir fresh init (AGENTS.md + docs/.gitkeep + project phase list + born-at-init stores only — no `roles/`, no `roles/README.md`, no `TEMPLATE.md` copies; registry entry at running HEAD under the new header), and a full read of `git diff cf3e87b..644eb12` (exactly the three contract files). Preserved settings behavior (parse failures, tilde rendering, dead-entry prune, check-mode exit semantics) is pinned by the unchanged tests in `tests/bee.test.mjs` and `tests/bee-init.test.mjs`, all passing. Forward contracts check out: `legacyCentralCopyPaths` is exported for task 4 (overrides excluded by construction), `ensureManagedBlock` is the standalone shared renderer task 4 needs, `refreshSkillsRegistration` is module-level for task 5's `cmdUpdate`, and the registry reader round-trips `commit -` (pinned). No intent-vs-letter conflicts found; no escalations.

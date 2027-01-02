# Review — P11 task 6 (init PATH probe) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 6
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task6-verify-r1.md
Branch: task/11-inbox-lifecycle @ HEAD (worktree /home/saphron/BeeHarness-task-inbox-lifecycle)

## Verdict

CHANGES-REQUESTED — two blockers, both claim-vs-evidence, not code.

## Blocking

1. **Claim-vs-record:** the plan's machine header says `task-6: done` citing
   `task6-verify-r1.md`, and the Task-6 boxes are all `[x]` — but that record at
   HEAD is the **wrong-worktree FAIL artifact** (verdict FAIL, dated 23:03:26,
   FAIL body path `/home/saphron/BeeHarness/tests/bee-init.test.mjs` = main
   checkout; introduced in b387cd0, replacing the genuine PASS record dated
   23:03:37 that 3bd6bf8 committed). State is ahead of its evidence.
   Fix: re-run `bee verify --task 6` in this worktree and write a genuine PASS
   record before the done-claim stands.
2. **The test step never landed.** The plan requires ≥ 2 tests in
   `tests/bee-init.test.mjs` (BEE_PROBE_PATH fake-bee → no note; empty probe
   dir → note, exit unchanged) plus a grep asserting the default constant list.
   `grep -c BEE_PROBE_PATH tests/bee-init.test.mjs` = 0; no commit on this
   branch ever touched that file for task 6. The checked `[x]` test step is a
   false claim, and the genuine PASS record passed trivially (no new tests).
   Fix: implement the two tests + the constant grep, then re-verify.

## Should fix

- `bin/bee.js` (cmdInit probe block): the plan says spawn with a "stripped env";
  the implementation passes `{ ...process.env, PATH: probePath }` (full env,
  PATH replaced). Behaviorally equivalent for `command -v`; note only.

## Notes

- Code itself is conformant otherwise: probe list overridable via
  `BEE_PROBE_PATH` (the plan's seam), fixed daemon list as default, note
  placed after the settings (reg) output, diagnostic never touches the exit
  code (`code` computed from `[reg, removal, machine, scaffold]` only).
- Evidence base: `node --test tests/bee-init.test.mjs` (27/27), `npm test`
  (467/467), `node bin/bee.js dispatch check` (6 ok) — all green in this
  worktree; read 3bd6bf8/b387cd0/1287cdb history for the record forensics.

# Review: P11 task 4 — `bee dispatch` — the model allow-list

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer (bee-review dispatch, round r1)
**Plan section:** /home/saphron/BeeHarness/.hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 4
**Verify record:** /home/saphron/BeeHarness/.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task4-verify-r2.md — **on disk this record's verdict is FAIL** (see Blocking)
**Work reviewed:** commit 53ade68 in /home/saphron/BeeHarness-task-inbox-lifecycle: `bin/bee.js` (+79), `tests/bee-dispatch.test.mjs` (+64) — read in full.

## Verdict

Fix first (CHANGES-REQUESTED) — the code itself matches the spec on
every point this review probed (table, subcommands, outputs, exit
codes, isCreditExhausted, 6 tests, usage line, commit message), but
the task-4 done state in the plan is ahead of its evidence: the cited
verify record says FAIL, so the state cannot stand until a genuine
PASS record exists.

## Blocking

- `.hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md:91` (main
  checkout, uncommitted edit) and the Task 4 checkboxes (lines
  242–281, same edit) — the plan marks task-4 done citing
  `.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task4-verify-r2.md`,
  but that record on disk has verdict FAIL: `node --test
  tests/bee-dispatch.test.mjs` · exit 1: "Could not find
  'tests/bee-dispatch.test.mjs'". The record was run from the main
  checkout, where the task's files do not exist (they live only in
  the task worktree) — the same wrong-worktree failure mode as the
  deleted r1. The dispatch brief said "r2 PASS"; the record says
  FAIL. A checked box backed by a FAIL record is a state ahead of
  its evidence and blocks on its own. Suggested fix: re-run
  bee-verify for task-4 in /home/saphron/BeeHarness-task-inbox-lifecycle
  (this review re-ran the check contract there: 6/6 tests, exit 0),
  write the PASS record, and only then let the done line and checked
  boxes stand.

## Should fix

None — no code finding rose to this tier.

## Notes

- `bin/bee.js:189-191` — bare `bee dispatch` (no subcommand) prints
  the list plus a hint line ("N dispatch type(s) — bee dispatch
  <type> prints one"), exit 0. The plan specifies only
  `<type> | list | check`; the bare form is a sensible default, noted
  so the loop knows it is deliberate.
- The DISPATCHES table (bin/bee.js:3548-3566) carries the six types
  with models/thinking/backups verbatim from the plan; only
  whitespace differs from the plan's aligned block. The values are
  the contract and they match — recorded so nobody hunts for a diff
  that isn't there.
- `bee dispatch check` (bin/bee.js:3612-3621) validates
  provider-prefixed non-empty model/backup strings, thinking ∈
  {low, medium, high}, and backup provider ≠ primary provider — the
  plan's "non-empty" is satisfied by the stronger `includes('/')`.
  The tests also re-derive the invariants from `list` output
  (tests/bee-dispatch.test.mjs:57-68), a good extra beyond the plan.

Evidence base this review ran itself, all in the task worktree
against 53ade68: `node --test tests/bee-dispatch.test.mjs` (6/6
pass, exit 0); full suite `npm test` (467/467 pass); real-CLI probes
— `dispatch implement` prints the exact spec'd line exit 0;
`dispatch poet` exit 1 listing the six types; `dispatch check`
prints `bee dispatch: check — 6 type(s) ok` exit 0; bare `dispatch`
prints the list exit 0; usage line present at bin/bee.js:120;
`isCreditExhausted` matches the three credit shapes and rejects
ordinary failures, empty, and undefined. Claim-vs-record: the
worktree plan has no task-4 boxes ticked and no done line — the
state flip exists only as the main checkout's uncommitted plan
edit, which is what the Blocking finding addresses.

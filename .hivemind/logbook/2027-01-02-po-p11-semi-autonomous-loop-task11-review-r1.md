# Review — P11 task 11 (adoption Levels section) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 11
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task11-verify-r1.md

## Verdict

APPROVE — with one should-fix.

## Should fix

1. **The adoption test was not extended.** The plan's step 3: "the adoption
   test in bee-init asserts doc invariants — extend it: ≥ 1 assertion that
   `## Levels` and `bee level` appear." tests/bee-init.test.mjs's adoption
   test asserts the sync/roles invariants but nothing about Levels. Fix:
   add the two assertions to the existing adoption test, re-run.

## What is good

- `docs/adoption.md` "## Levels" section present, plain-language, durable:
  L0/L1/L2 semantics per the design; irreducible gate list; `bee level`
  as pure read with no write command (keeper edits by hand); `level :: L1`
  scaffold default; the relay form (`bee inbox relay` — what, path, row);
  `bee ping` + the standing-tabs L1 contract; L2 judge named-not-built.
  No status prose.
- Evidence: `npm test` 467/467; `grep -c "## Levels"` ≥ 1.

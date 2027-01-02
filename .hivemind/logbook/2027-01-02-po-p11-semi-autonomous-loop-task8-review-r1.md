# Review — P11 task 8 (dispatch one-liners + launch-cwd) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 8
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task8-verify-r1.md

## Verdict

CHANGES-REQUESTED — one must-fix carried from the shared file corruption;
everything else conformant.

## Blocking

1. **`skills/loop/bee-loop/SKILL.md`'s dispatch one-liner carries a mojibake
   em dash** (`thinking:` â a record… — bytes C3A2 C280 C294 instead of —).
   The plan says "insert this exact line" in all six skills; bee-loop's
   deviates by bytes (the other five are byte-clean). Root cause is the
   file-wide double-encoding documented in task 7's report — the same
   re-encode pass fixes this line too.

## Should fix

- None beyond the above.

## What is good

- Dispatch one-liner present in all six skills at the named sites:
  bee-loop "The cycle, per task" (top), plan-review "## Cold dispatch",
  bee-review Input, bee-verify "## Run the command", skill-tester
  "## How to run it", argue "## How to run it" — all six grep-clean for
  `bee dispatch` except bee-loop's one corrupted em dash.
- IN-029 launch-cwd paragraph in bee-loop immediately after the model line,
  clean bytes, content matches the phase-row scope (observed cwd vs task
  worktree, Record logs cwd, mismatch stops and re-dispatches).
- Empty-review sentence in bee-review (end of Report section) and
  bee-plan-review (top of "## The report") — both present.
- `node bin/bee.js dispatch check` → `6 type(s) ok`, exit 0.
- Evidence: `npm test` 467/467 in this worktree.

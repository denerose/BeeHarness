# Review — P11 task 7 (bee-stop-and-ask + invocation lines) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 7
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task7-verify-r1.md

## Verdict

CHANGES-REQUESTED — one must-fix: skills/loop/bee-loop/SKILL.md is
byte-corrupted file-wide, including the task-7 invocation line.

## Blocking

1. **`skills/loop/bee-loop/SKILL.md` is double-encoded UTF-8 (mojibake).**
   Bytes C3A2 C286 C292 (mojibake "â†'") where `→` should be — 12
   occurrences — and C3A2 C280 C294 ("â€"") where `—` should be — ~27.
   Corrupted lines include the front-matter `description` (visible in every
   skill listing), the pre-existing step prose, AND the task-7 invocation
   line (line 113: `gates â the keeper` instead of `gates → the keeper`).
   The plan requires the same wording in all three skills — bee-loop's is
   not the same wording (bytes wrong). Introduced in the b387cd0 /
   51d7e6b "law text from main reconciliation" pass (69e2d48, pre-P11, is
   clean; both post-pass copies share the corruption; main's copy has it too).
   Fix: one re-encode pass over the file — replace the mojibake sequences
   back to `→` / `—` — then re-verify. Do not hand-retouch line by line.

## Should fix

- (same file, same pass) the task-8 dispatch one-liner in bee-loop carries a
  mojibake em dash (`thinking:` â a record…) — see task 8's report; the
  re-encode pass above repairs it too.

## What is good

- `skills/thinking/bee-stop-and-ask/SKILL.md` is conformant and clean: front
  matter (kit/name/description) ✓; gate list verbatim ✓; table rows L0/L1/L2
  verbatim ✓ (L2 row ends "wait for the keeper… the judge slot is named, not
  built" per the L2-without-judge ruling); two failure shapes verbatim from
  boundary design §6 ✓; level read-only boundary line ✓.
- Invocation-line placement correct in all three skills: bee-loop end of
  "The cycle, per task" (before States), bee-verify end of "Run the command"
  (before "Judgment you keep"), bee-review end of "What to judge" (before
  "Report"). bee-verify and bee-review lines are clean bytes ✓.
- Evidence: `node --test tests/bee-init.test.mjs`, `npm test` 467/467,
  structure-check 0 findings (map pattern `skills/<kit>/<name>/SKILL.md`
  covers the new home).

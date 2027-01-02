# Review — P11 task 9 (relay + level law in bee-relay and role files) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 9
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task9-verify-r4.md (latest of r1–r4)

## Verdict

CHANGES-REQUESTED — the task-9 fix rounds DESTROYED the role files; the
grep checks pass on wreckage.

## Blocking

1. **`roles/power-planner.md` and `roles/project-orchestrator.md` are gutted**
   (105 and 63 lines; main's copies of the same work are 188+). The chain:
   3629f02 "re-apply role relay law lost in reconciliation" double-encoded
   every em dash in both files (— → â€"); 4b7452d "PO relay law rebuilt"
   then DELETED every mojibake line instead of repairing the encoding —
   removing ~97/~104 lines of pre-existing role law. Result at HEAD:
   - PP: sentences chopped mid-clause throughout ("**Directing other agents
     is a power exercised with care.** This" — body gone; "a dated decision
     record is for the rare hard-to-reverse call whose why" — chopped; the
     Surface-freshness / Directed-messages / Session-log-layout /
     Claim-with-commit / Durable-lessons / Consumed-inputs bullets all
     truncated; its Mode block sentence chopped mid-sentence).
   - PO: `## Entry` EMPTY; `## Keeper gates` reduced to orphaned fragments;
     `## Boundary with power-planner` EMPTY; Working style truncated;
     Continuity protocol truncated.
   These are pre-existing role-law paragraphs from earlier phases — not
   P11 scope. The task-9 grep checks pass because the specific inserted
   strings survive; the checks cannot see the destruction.
   Fix: restore both role files from the last good full state (e44eab7's
   versions carried the pre-P11 law + the task-9/10 additions cleanly;
   `git show e44eab7:roles/power-planner.md` etc.), then re-apply on top
   ONLY what later tasks changed, then re-verify r5.
2. **PP Boundaries bullet duplicated and truncated at EOF** — the
   "At L1/L2, PP enters via a relay item…" bullet appears twice; the second
   copy is cut mid-sentence ("L0's never-a-subagent," then file end). Fix
   is part of the restore above.

## What is good

- `skills/thinking/bee-relay/SKILL.md` "Relay form is enforced (2027-01-02)"
  section: present, clean bytes, scoped to the inbox relay item (not the
  keeper-passed relay block), matches boundary design §6b language and the
  plan's required paragraph nearly verbatim.
- The task-9 law strings themselves survive in the gutted files: PP
  "Never edit the level…" + relay-entry bullet; PO's L1/L2
  forks-to-PP escalation paragraph + never-edit line.
- Evidence: `npm test` 467/467; task-9 greps pass on the wreckage — which
  is precisely why this review exists.

# Review — P11 task 10 (handoffs retired) — r1

Role: project-orchestrator (cold reviewer)
Plan: .hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 10
Verify record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task10-verify-r1.md

## Verdict

CHANGES-REQUESTED — the skills/AGENTS/GLOSSARY work is done well, but the
role-file half was destroyed by the task-9 fix chain and the task-10
verify record is stale against HEAD.

## Blocking

1. **No wake line in either role file.** The plan's task-10 step and the
   handoffs-retired design both require the constant wake line in each
   role file's Continuity section; the plan's verification step ("assert
   the wake lines name the memory path — grep ≥ 1") FAILS at HEAD:
   `grep -c "wake line" roles/power-planner.md roles/project-orchestrator.md`
   = 0 and 0. The original sweep (e44eab7) HAD PO's wake line ("You are
   the project-orchestrator for BeeHarness… Read
   .hivemind/sessions/project-orchestrator.md — the Current-state block…");
   the 3629f02/4b7452d mojibake chain deleted it, and PP's was never
   committed on this branch. bee-handoff's "Print the wake line" step
   (read via `bee role show <role>`) cannot work without it. Fix: restore
   the role files per task 9's blocking finding and include both wake
   lines + the L1/L2 refresh rule + PO's crash-recovery distinction.
2. **Stale evidence:** task-10's PASS record (r1, 23:16:18) verified
   e44eab7's GOOD role files; the destruction landed minutes later
   (3629f02 23:17, 4b7452d 23:24). The record verifies a state that no
   longer exists. Fix: after the restore, re-run `bee verify --task 10`.

## Should fix

1. **AGENTS.md's context-management bullet was not amended — a contradictory
   sibling was added instead.** The old bullet still says a handoff's
   "final step hands the keeper a **wake prompt** (fenced markdown: who it
   is, how to pick up; the files carry the content, the prompt is the
   pointer)" while the new adjacent bullet says handoff files are retired
   and the wake line is the constant in role files. Contradictory standing
   law; the plan said AMEND the bullet. Fix: fold the old tail into the
   new model (one edit).
2. **AGENTS.md's "Session memory" bullet (Layout & continuity) not
   extended** per the plan's step 4(2) — it still lacks "top block is
   Current state, maintained in place… wake = block + last three entries…
   the constant wake line lives in each role file's Continuity section"
   (that content sits in the Rules-of-engagement bullet instead). Fix: add
   the clause to the named bullet.
3. **Boundary design §4 still says "the two continuity files"** — the plan's
   task-10 design step required adjusting it to match the amended §1 (one
   continuity surface). §1 WAS edited correctly ("PP's one continuity
   surface since handoff retirement"); §4 was not. The design file is
   LOCAL-FLUID (not in git) — fix in the working-tree copy
   `.hivemind/designs/2027-01-02-pp-read-only-boundary.md`.

## What is good

- `skills/thinking/bee-handoff/SKILL.md` rewritten per the design: block
  update + closing entry + printed wake line; continuity-law check kept;
  no handoff file written; `.pi/handoff-<role>.md` era named retired.
- `skills/thinking/bee-pickup-handoff/SKILL.md`: handoff read dropped;
  boot = memory (block + last three) → law-changed re-read → verify vs
  repo → announce; never re-interviews the keeper.
- `skills/GLOSSARY.md`: handoff entry amended (files retired, wake line) +
  new **wake prompt** entry ✓.
- Old handoff files deleted from disk (no `.pi/handoff-*.md` anywhere).
- Boundary design §1 edited (one continuity surface; retired file named in
  a historical parenthetical).
- Evidence: `npm test` 467/467; structure-check 0 findings.

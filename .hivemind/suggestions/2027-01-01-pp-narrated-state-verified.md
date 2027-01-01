# Suggestion — claims about another agent's state get verified live

**Date:** 2027-01-01
**Project:** BeeHarness
**Role:** power-planner (session hindsight)
**Scope:** repo (both role files — extension of claim-with-commit)

## What happened

Twice in one day, the same root: I narrated PO's state from my own
last action instead of checking. First "PO is still working on the
defect" (it had finished and closed the item); then "P9 unblocked,
PO may now plan" (PO had kicked off, ruled D1-D3, escalated four
design gaps, and was holding W2 on my answers). The keeper: "stop
this assumption that things don't happen without you."

## Suggestion

Extend claim-with-commit in both role files with one line:

> A claim about ANOTHER agent's state is held to the same standard
> as a claim about a record: verify live (`git log`, the inbox,
> the phase rows) before narrating it. Parallel agents move
> without you.

Origin: two stale narrations in one session, both caught by the
keeper, both wrong in opposite directions (work done that I said
was running; work running that I said was waiting).

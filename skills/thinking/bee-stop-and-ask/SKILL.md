---
kit: thinking
name: bee-stop-and-ask
description: The stop-and-ask check — whether the current moment needs the keeper or can move agent-side. Reads the repo's automation level from .hivemind/config.toon (bee level). Use at the named decision points of bee-loop, bee-verify, and bee-review; the levels govern what happens after the check, not whether it runs.
---

# bee-stop-and-ask

Run `bee level` first (it reads and validates the repo's dial). Then
answer one question:

## The question

Am I about to cross a gate, or is this inside the ratified design?
Inside the design → act by the level (table below). At or beyond a
gate → stop for the keeper at EVERY level. Never a relay.

## The gates (every level)

SOUL/identity changes · irreversible acts (deletion, publishing,
spending) · direction changes beyond the ratified design · anything
the repo's config names in `gates ::`.

A gate never compresses. The keeper decides; the decision lands
where it applies (task-scoped → the plan, phase-scoped → the phase
list).

## Not a gate — act by the level

| level | what happens |
|---|---|
| L0 | an ask_user card to the keeper (current law) |
| L1 | a relay item to PP — `bee inbox relay power-planner <record> --row <phase>` + `bee ping power-planner <id>`; PP answers from the design and its mandate or escalates on judgment |
| L2 | same as L1, plus digests to the keeper; above the risk threshold → wait for the keeper (the judge slot is named, not built) |

L2 reads as L1 with digests instead of appeals — until the first L2
repo exists, its table row ends at "wait for the keeper".

## The two failure shapes this skill stops

(From the read-only boundary design §6, one line each:) claiming or
acting on another agent's state from memory instead of from the
store; putting gates, timing, or recipient state in a relay —
relays carry what, path, row.

## Boundaries

- The level never changes from the agent side — `bee level` is a
  pure read; the keeper edits `.hivemind/config.toon` by hand.
- PP's answer-or-escalate is PP's judgment; this skill only routes
  the question.
- "Do I need to stop and ask" is an ongoing tweak, never
  one-and-done: when a real episode shows a gap in the table, the
  fix is an edit to this skill through the normal skill lifecycle.

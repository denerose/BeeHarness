---
kit: thinking
name: bee-handoff
description: Compacts a role's session into its session memory — the Current-state block updated in place plus a closing entry — and prints the role's constant wake line; ends with a memory sync. Handoff files are retired; this is the block-update ritual. Use when a role's context runs short or its session ends with work in flight. Waking is bee-pickup-handoff's. Never a parking-lot sweep.
---

# bee-handoff

from: same role, fresh context. The session memory's Current-state
block carries the state — this skill updates it, appends the
closing entry, and prints the role's constant wake line. No
handoff file is written; the
`.pi/handoff-<role>.md` era is retired.

## Before running: the continuity-law check

Confirm this is a same-role refresh the role file's continuity
law permits. Where the role's law says delegate-harder or
crash-recovery-only, that law wins over this skill: say so and
stop. A keeper-directed compaction is not such a handoff: the
pair serves real context breaks, and a keeper-directed pause is
one of them.

## Update the Current-state block

Assemble the state from three places: the session memory's own
Current-state block, this session's work — files touched, commands
run, decisions made and why, errors and how they resolved — and
the repo itself (`git status`, `git log --oneline`). The block is
written from absorbed state, not from recall of the last hour.
It carries, in place (overwrite, never append): role and working
mode with standing corrections; in-flight threads with paths; next
moves; open inbox; environment notes; an as-of stamp. Honest
states only: half-finished work is named half-finished.

Refresh the block with scoped tidy authority — no per-step keeper
asks. Surfaces the keeper gates (parking resolves, decision
records, the report's keeper zone) stay gated.

## Append the closing entry

One numbered entry at the end of the log (append-only IDs, never
renumbered): what happened this session, decisions made, where the
work sits now. Cite entries as number + date.

## Print the wake line

The role's wake line is a constant in the role file's Continuity
section — read it with `bee role show <role>` (role law resolves
through the CLI, never an assumed copy in the repo) and print it
verbatim. It names the role, the memory path, and "the block and
the last three entries, announce role and first move, don't
re-interview the keeper." When no peer session is awake and the
successor is machine-spawned, the keeper (or the sender) runs it
with `paseo run` — L1 leaves tabs to the keeper; spawn-on-demand
is L2's.

## Memory sync, then hand over the line

Two steps end the ritual, in order:

1. **Memory sync** — the Current-state block update above IS the
   sync; the ritual is not done until the block is written and the
   entry appended.
2. **Hand over the wake line** — give the keeper (or the sender)
   the printed wake line with a one-line state summary. This is
   the ritual's last act.

## Judgment kept

Reading repo state, deciding what the block keeps/updates/drops,
and how much session becomes block are the judgment — nothing
here is deterministic enough to script; the block is written once,
from state only this session has.

## Boundaries

- No parking-lot sweep and no promotion offers — those belong to
  closing work (design loop-backs, session close, phase gates),
  when something actually ended. A handoff is a refresh.
- Continuity surfaces only: this skill reads and writes session
  memory; no implementation rides along.
- Same role, fresh context. Cross-role context moves by relay
  (GLOSSARY: relay), never by handoff.
- The reading half of the pair is bee-pickup-handoff's, sibling in
  this folder.

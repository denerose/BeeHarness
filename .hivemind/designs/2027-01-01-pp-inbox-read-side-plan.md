# Inbox read side — plan (not actioned)

<!-- machine
status: picked-up
phase: 9
hash: f53916f
merge: -
-->

**Date:** 2027-01-01
**Status (prose mirror):** live — planned on keeper direction;
executions NOT run. The law lines land via the P9 kickoff relay;
bit-work delivery (item 5) is live PP practice now.

## The gap

The inbox channel has a write half and no read half: PP's directed
messages (IN-003, open 54 days, never read) reach the queue; no law
makes the recipient look. Result: the channel correction and the
commit-record ruling were delivered into a drawer.

## The plan

1. **The read-side law** — one line each in THREE role files:
   `roles/project-orchestrator.md`, `roles/keeper-secretary.md`,
   and `roles/power-planner.md` (PP's own — the gap found in
   review: PP receives KS's routed notes and has no read ritual
   either), drafted:

   > Read `bee inbox list --for <role>` at session start; open
   > items are pending work.

   Delivery: the P8-D4 precedent — the P9 KICKOFF assigns PP this
   as a pre-loop relay task (law lands before the loop opens; PO
   verifies then plans). Not free-floating on the keeper's word:
   out-of-queue work reaches PO only via the keeper at kickoff or
   a phase home.

2. **IN-003 re-delivery** — after the law lands, PO's next session
   start reads the queue through the new ritual (P9's own kickoff
   is that session start); re-send only if the item reads stale
   after that. No new content.

3. **Commit-record re-rule** — never reached PO, so never
   deliberated. The design conversation of 2027-01-01 (PP's working
   set local; designs local-fluid, committed at pickup; ADRs
   committed) is the keeper's to rule fresh; once ruled, it routes
   to P9 planning through the now-working channel.

4. **Open at P9 planning** — CLOSED (2027-01-01): no separate
   inbox render — the KS report-review walk IS the rendered view;
   the role-file lines carry the ritual. The P9 build consumes this
   as settled.
5. **Bit-work delivery (the doorbell half)** — the inbox records
   small work; delivery to a RUNNING recipient is one command:
   `~/.local/bin/paseo send <agent-id> "IN-N: <one line>"` —
   ALWAYS the absolute path: daemon-spawned agent sessions lack
   `~/.local/bin` on PATH, so bare `paseo` fails as "command not
   found" (verified twice — PO misread it as "no running peers"
   and skipped its doorbell). Resolve agent ids with
   `~/.local/bin/paseo ls --json`. Classification: bug fixes, defects, and mechanical
   landings of already-ruled lines are MAINTENANCE, not direction —
   deliverable agent-to-agent without the keeper; anything
   choosing between futures stays keeper-gated. LIVE NOW as PP
   practice (PP delivers maintenance to PO as inbox item + send);
   the recipients' read half lands at P9 (item 1). KS ROUTING
   RULED (keeper, 2027-01-01): KS does NOT send to PO — KS sends
   to PP, and PP triages: maintenance → PP delivers to PO;
   direction → the keeper. KS is pure courier, PP holds the
   judgment. The direct-delivery exception (keeper-dictated
   verbatim messages straight to PO) was considered and DEFERRED
   2027-01-01 — address only if real friction appears; do not
   re-litigate.

## Feeds

P9 planning; the KS design note (the report-walk reads the same
queue); the commit-record map (awaiting re-rule).

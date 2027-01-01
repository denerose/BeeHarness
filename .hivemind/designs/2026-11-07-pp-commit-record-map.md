# Commit-record map — design note

<!-- machine
status: picked-up
phase: 9
hash: ad4ed84
merge: -
-->

**Date:** 2026-11-07
**Status (prose mirror):** live — ruled by the keeper after a
bee-argue run (two dispatched cases, summarized with
recommendations); binary per class, no commit-timing rules.

## The decision

Git holds what needs **history/backup** or needs to **ride task
branches**. Everything else lives on disk only (gitignored files
stay readable by every local reader — ambient pickup reads the
filesystem, not history). Binary per class; "when to commit" rules
are banned — a class is in or it is out.

## IN (with the case, one line each)

- **Product, law, ADRs, phases** — the record itself; the ADRs are
  the keeper's why-record, written rarely on the keeper's word;
  phase rows are PO's queue.
- **The logbook** — the one ephemeral-flavored IN: the task-branch
  diff is the review artifact (ADR-012) and the dispatcher boundary
  reads evidence through git, never through worktree disk
  (ADR-011); mid-flight reviews `git show` branches from the main
  checkout. Compaction (phase close) keeps the steady state lean —
  the volume fix is what final-round entries contain, never where
  they live.

## OUT (gitignore; files stay on disk)

- **keeper-report.md** — derived view; regenerable; its durable
  content lives in the stores.
- **status.md** — transient state; becomes a CLI-protected
  structured store first (single-writer via `bee`), then untracked.
- **suggestions/ including planned/** — scaffolding by design;
  inventory notes carry the content summaries.
- **.pi/handoff-*** — each rewrite supersedes; successors read disk.
- **PP's memory store (REVISED 2027-01-01, keeper ruling: PP exists
  locally — "you only exist locally")** — the store is working
  memory, not a record; its durability path is graduation into
  law, not git. Machine loss takes the lessons; accepted.

## Designs — REVISED (keeper ruling, 2027-01-01): local-fluid,
committed at pickup

Live design notes are untracked and fluid while PP works (zero
commits during design sessions — the clash elimination). When a
phase consumes one, the PICKUP step commits a snapshot and stamps
it: the hash pin works on the snapshot, and drift detection gets
stronger (the local file vs the pinned commit shows exactly what
evolved since pickup). Pre-pickup history of drafts is not kept —
nothing consumed a draft. Consolidation archives superseded text
in the note itself (locally) instead of relying on git history.
Execution: the gitignore sweep + `bee design pick-up` gaining the
snapshot commit are P9 build work.

## Historical (superseded by the 2027-01-01 revision)

The original 2026-11-07 IN list included the TOON stores as
"durable state" — overturned by the local-existence frame: the
stores that matter to OTHERS ride the classes above; PP's own
store is local. The deferred P8 sweep (gitignore status/report/
suggestions/handoffs) is superseded by this fuller shape.

Accepted costs: last-write-wins on concurrent status writes
(transitional — the structured store replaces the hand-edited
file); machine loss takes routed-suggestion origin text
(summaries survive in inventories); handoff history gone (nothing
reads it).

## Feeds

P8 items 30–32 (the gitignore sweep; the status store build; the
optional task-commit batching — tool behavior, not a rule).

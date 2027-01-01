# ADR routing model — design note

<!-- machine
status: live
phase: -
hash: -
merge: -
-->

**Date:** 2027-01-01
**Status (prose mirror):** live — model ruled in conversation
(keeper question, 2027-01-01); the shipped-text fixes below are
PLANNED, drafted, routed — not landed.

## The problem

The shipped kit teaches consumer projects to write ADRs for every
keeper decision (bee-brainstorm step 4: "every decision worth
remembering gets an ADR"), the seeded glossary defines ADRs as the
decision home, and bee-hindsight reinforces the ritual. The
decision that consumers never get ADR-writing was made here but
never propagated to those surfaces — the shipping test applied to
itself and failed. Observed live: the consuming project's planner
writes many wordy ADRs where design-doc/README updates belong.

## The model (keeper-ruled direction, 2027-01-01)

Decisions route by weight:

- **Local, reversible, or descriptive** — update the document the
  decision changes (design doc, README, rules, plan). The document
  is the record; no separate artifact.
- **Hard to reverse, and the WHY must outlive the docs that
  describe the WHAT** — the rare constitutional call — earns a
  dated decision record. Few in any project.

The archive copy of a decision is a second source of truth that
must be kept in sync; the default is the living document.

## The fixes (drafted; shipped-kit text — PO's build lane, with
keeper sign-off as law-touching text)

1. **bee-brainstorm step 4** — replace "Record keeper decisions as
   ADRs … Every decision worth remembering gets an ADR" with:

   > Land each keeper decision in the document it changes — the
   > design doc, the README, the rules — as it is agreed (a
   > decision is what the keeper decided, not what the conversation
   > concluded; when unsure, offer first). A separate dated
   > decision record is for the rare hard-to-reverse call whose
   > why must outlive the docs — most decisions never need one.

2. **Seeded glossary** — drop the standalone ADR entry from the
   21-term set, or rewrite it to the exception shape (one line:
   rare, hard-to-reverse, why-outlives-docs); the "memory
   ownership" entry rewords to "decision records are the keeper's"
   without the ADR-keeping frame.

3. **bee-hindsight** — inputs: "the design notes and decision
   records (wherever this project keeps them)"; the examination
   question: "which decisions turned out wrong or dated badly?
   (Link the record.)"

4. **Here (PP's role file, keeper's word)** — the mandate line
   softens to the same routing: decisions land in the document
   they change; a decision record only when the keeper wants the
   why archived.

## The sweep lesson (generalizes)

Every "do not ship X" decision needs its propagation checked
against the shipped surfaces — skills' text, glossary, guidance,
scaffolding — not just the boundary greps. Add "ADR" to the
boundary grep patterns for shipped text (this leak was invisible
to the sweep because ADR mentions were never in the pattern).

## Feeds

PO (the shipped-text fixes — bit-work-sized, sign-off-gated);
PL-PP-006 (less ADR volume = less distillation); the seeded
glossary's term set.

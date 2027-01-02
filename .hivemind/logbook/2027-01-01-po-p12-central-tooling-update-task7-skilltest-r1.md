# Skill lifecycle evidence — P12 task 7 (handoff pair)

**Role:** project-orchestrator
**Subject:** cold comprehension tests (bee-skill-tester) for the revised
`bee-pickup-handoff` and `bee-handoff` skills (P12 task 7)
**Under test:** commits 06e9071 (revision) and 3704dd4 (comprehension fixes)

## Method

One cold subagent per skill (the bee-skill-tester pattern), each reading
only the skill and the files it references, given a realistic
first-person scenario with a pressure element:

- **bee-pickup-handoff**: waking into a role from a handoff that names
  no boot sequence, with bare `bee` absent from PATH.
- **bee-handoff**: compacting mid-phase on the keeper's word with no
  session memory, with bare `bee` absent from PATH.

## Findings → fixes (both dispatches synthesized; shared findings first)

| # | Finding (both testers unless noted) | Fix (commit 3704dd4) |
|---|---|---|
| 1 | `bee role show` named as a bare command with no location, no fallback, no missing-CLI branch — the mandated instrument is undiscoverable from the skill when off PATH | Both skills: "The `bee` CLI ships in the harness checkout that ships this skill: when bare `bee` is not on PATH, run `node <that-checkout>/bin/bee.js` instead — this skill's own folder lives in that checkout." |
| 2 | Pickup default boot chain diverged from the handoff pair's canonical chain, and "the memory and status surfaces it names" had an ambiguous referent (handoff or role file — one reading dead-ends) | Pickup default now matches the sibling's chain exactly: handoff → memory/status surfaces the repo's rules name → rules files (root rules, glossary, role file via CLI) |
| 3 | "the glossary (repo-local)" named no repo — a successor in a consumer repo cannot resolve it | Handoff boot sequence now says "the glossary (the harness's skills/GLOSSARY.md, sibling of this skill's folder)" |
| 4 | "a role without one skips this step" read two ways: rules name no memory file vs. the named file absent on disk | Disambiguated: "a role whose rules name no memory file skips this step, and a named file that does not yet exist is created with its standing sections" |
| 5 | Continuity-law veto fired on "delegate-harder" even when the keeper directed the compaction — cold reader could refuse the keeper's direct instruction | Handoff veto now carries the role-law carve-out: "A keeper-directed compaction is not such a handoff: the pair serves real context breaks, and a keeper-directed pause is one of them." |
| 6 | Writer honors a role-file handoff-path pin; reader's path formula was flat (pickup tester) | Pickup now: "A role file may pin a different handoff path; where it does, that path wins." |
| 7 | Role identification circular with no session memory (handoff tester) | Handoff now lists three sources: "the session memory, the keeper's direction, or the role file" |
| 8 | "repo-local files" could not cover law resolving into the harness checkout (cross-repo git-log underspecified) | Pickup law section: "Law that resolves into the harness checkout — the glossary, a central role — lives in a different repo than the handoff: re-read it rather than diffing it." |
| 9 | Handoff dating modeled two states; a third exists (untracked now, tracked in the past → stale date) | Hardened: "no reliable history — untracked (the usual case; handoff paths are often gitignored), or last tracked before the file on disk was written" |
| 10 | "the root rules file" never named (both, minor) | Named: "(AGENTS.md)" |

## Not fixed (out of scope, recorded)

- The role file itself (`roles/project-orchestrator.md`) carries dated
  provenance stamps ("codified 2026-11-01 from observed behavior — the
  P2, P3, and P7 runs…") — the handoff tester flagged this against the
  writing standard's role-file clause. Role-file law sweep is P13's
  scoped work (the P13 row's law-sweep item), not task 7's; recorded
  here for that phase.
- Wake-prompt ordering vs. skill ordering (keeper says read-handoff-
  first-then-pull; skill says pull-first) — user instructions take
  precedence by the meta-rule; the tester noted it, no skill change
  needed.
- The main checkout's `bee.js` lacks the `role` subcommand until this
  phase merges — an environment fact of the phase-in-flight, not a
  skill defect.

## Verdict

Both skills now survive their pressure scenarios: the missing-CLI
fallback, the boot-chain alignment, and the pronoun/glossary/memory-sync
disambiguations close every gap that would stop or mislead a cold
reader. A second comprehension round is not warranted — the fixes were
wording-level, not structural.

# Skill-review gate — P12 Task 7 (handoff pair, central tooling revision)

**Role:** project-orchestrator
**Reviewer:** bee-skill-review r1, cold dispatch — workspace
`/home/saphron/BeeHarness-task-docs-central-tooling` @ 3704dd4
(revision window `8938692..3704dd4`: commits 06e9071, 3704dd4)
**Under review:** `skills/thinking/bee-pickup-handoff/SKILL.md`,
`skills/thinking/bee-handoff/SKILL.md` (current text, whole files)
**Evidence weighed:** `.hivemind/logbook/2027-01-01-po-p12-central-tooling-update-task7-skilltest-r1.md`
(comprehension round — explains why the text reads as it does; this
review judges the current text, not the fixes' pedigree)

## Verdict

**FAIL — 3 blocking findings** (one procedure soundness, two
duplication). Fix or escalate before the texts are relied on; a
re-review after fixes is a fresh dispatch. Scripts-first, invariants,
and scope PASS on both skills. The drafts do not touch law — keeper
sign-off not required (statement and reasoning at the end).

Factual claims in the drafts were verified independently by this
reviewer: `node bin/bee.js role list|path|show` exit 0 and resolve
centrally both inside the repo and from an unrelated directory; the
file runs under plain `node` (no install step); the two `git log`
shapes named by the pickup parse and exit 0; `.pi/handoff-*.md` is
gitignored in the harness repo (supports "often gitignored"); the
pickup's default boot chain matches the writer's section 3 exactly.
The task-7 checks contract re-run clean (greps PASS; verify record
task7-verify-r1 already PASS).

## Dimension: procedure soundness — FAIL (1 blocking)

**B1. bee-handoff:29–31 — the role-identification step names a source
that cannot be consulted, and omits the one the rest of the system
already recognizes.** The text says the role is "whoever this session
runs as — read it from the session memory, the keeper's direction, or
the role file". The third source is circular: locating the role file
requires the very name it is supposed to supply. The consultable
source — a previous handoff's working-mode section ("which role the
successor resumes", this skill's own section 1), which the skill reads
anyway at line 40 — is not listed. In the pair's own crash-recovery
scenario (no session memory; the keeper says only "compact and hand
off"), a cold reader has no usable identification path while being
simultaneously forbidden to guess ("never guess it from the work's
shape"). The repo's own declaration rule treats a handoff as a
role-declaring surface: `roles/README.md` — "an agent knows which role
it holds because the keeper (or a handoff/session state) says so".
*Fix:* in the identification sentence, replace "or the role file"
with "or the previous handoff's working-mode section (read below,
before writing)". One line; aligns the skill with the README's
declaration rule.

Not findings, recorded as sound: the pull-refusal handling (never
force, never stash others' work, carry on and surface) matches the
dispatch-brief safety lines; the memory-sync disambiguation (rules
name no file vs. named file absent → created with standing sections)
is runnable as written; the dating hardening (untracked or stale
history → re-read all law) has a safe fallback in every branch; the
first-reply contract (announce role, mode, first move, drift) is
complete.

## Dimension: scripts-first compliance — PASS

Both skills name their commands inline (pull --rebase,
`git rev-parse --show-toplevel`, `git log -1 --format=%cd`,
`git log --since=`, `git status`, `git log --oneline`,
`bee role path/show`), and both carry a "Judgment kept" section that
draws the determinism line explicitly in both directions (ADR-014).
No script is restated — no `bee` subcommand exists for these steps —
and no deterministic check is buried: the commands are explicit, and
this reviewer ran each shape successfully. See advisory A5 for the
graduation candidate.

## Dimension: duplication — FAIL (2 blocking)

**B2. The bee-CLI invocation rule is pasted verbatim into both skills
with no canonical home.** bee-pickup-handoff:36–39 and
bee-handoff:35–38 carry the same sentence: "The `bee` CLI ships in the
harness checkout that ships this skill: when bare `bee` is not on
PATH, run `node <that-checkout>/bin/bee.js` instead — this skill's own
folder lives in that checkout." Grep confirms no other holder: the
glossary has no entry covering CLI invocation (the `bee- namespace`
entry covers naming only), and `docs/adoption.md` documents only the
symlink-on-PATH adoption path, not the off-PATH fallback. The rule is
general, not pair-specific — nine other skills name `bee` commands
(bee-loop, bee-verify, bee-project-update, …) and carry no fallback at
all — so per-skill pasting multiplies as skills gain CLI calls. Law
stated in two places drifts in one; this revision's own fix-round had
to edit both copies in lockstep, which is the maintenance cost the
dimension warns about. *Fix (points at the canonical text):* state the
invocation rule once in `skills/GLOSSARY.md` — extend the
`bee- namespace` entry or add a `bee CLI` entry (the glossary file is
script-owned; write through the glossary store commands) — and have
both skills link it, keeping only the command names inline.
Cold-readability is preserved: both skills already direct the reader
to read the glossary first, so the link costs nothing.

**B3. The role-resolution rule is stated in both skills and
paraphrased in two shipped docs — four statements, three wordings —
while the canonical glossary entry a skill should link is stale.**
"Role law resolves through the CLI, never an assumed copy in the repo"
appears at bee-pickup-handoff:35 and bee-handoff:33–34;
`docs/adoption.md` carries "Roles and templates live in the harness
and are read through the CLI; nothing central is copied into the
consumer"; `docs/guidance/how-to-be-a-bee.md` carries "resolved
through the CLI, never a consumer copy". The natural canonical text
for skills — the glossary `role` entry — still reads "a named agent
spec in `roles/`", which since central resolution is imprecise in a
consumer repo (its `roles/` holds only project and override roles).
*Fix (points at the canonical text):* update the glossary `role` entry
to carry the resolution rule once (what a role is, where it lives, how
it resolves — central by default, project and explicit override via
the CLI), then have both skills link that entry instead of restating
the rule. The two docs already point at the same behavior and need no
change. The mirror of the boot chain between writer and reader is
deliberate cross-document alignment and is not part of this finding.

Both duplication findings may be disputed on the mirror-pair rationale
(each skill must stand alone); a dispute escalates through the
dispatcher to the keeper, and until ruled the findings still block.

## Dimension: invariants — PASS

- **Role-agnostic** — no routing to roles anywhere in either text;
  `<role>` placeholders throughout; identification from surfaces, not
  from the work's shape.
- **Ambient pickup** — both skills run from their files plus the
  shared surfaces alone. The pair depends only on bee-native
  instruments (the `bee` CLI, the glossary, role files via the CLI,
  git) — ADR-015 compliant; no relayed briefing or session memory is
  required. The entry trigger each description names (the keeper's
  wake prompt; context running short) is the designed ambient entry.
- **Consistency with recorded decisions** — no conflicts found:
  AGENTS.md's context-management law (memory sync, never a
  parking-lot sweep, wake prompt as the final act) is matched exactly
  by bee-handoff's ending; the glossary `handoff` entry matches; the
  keeper-directed carve-out (bee-handoff:21–23) mirrors the
  project-orchestrator role file's own continuity law ("real context
  breaks (crash, keeper-directed pause)"); the central-resolution
  text implements the P12 plan's task-7 direction; the determinism
  split honors ADR-014 via both "Judgment kept" sections.

## Dimension: scope — PASS

Both descriptions match their bodies section-for-section; boundaries
sections are present and correct; each defers to its sibling for the
other half of the pair; neither does a sibling's job (no relay,
thread-close, or parking-lot content). Front matter matches the house
conventions (kit: thinking; name equals folder name).

## Advisory notes (no tier, never block)

- **A1 — bee-pickup-handoff:39–40.** The path-pin note arrives after
  the path formula (lines 26–28): a reader whose role pins a different
  path opens the formula path first and misses. Recovery exists
  in-section (the pin note sits three paragraphs later, with
  `bee role show` named beside it), so this is a stumble, not a gap.
  Hoisting one clause to the formula sentence — "…unless the role
  file pins a different path; where it does, that path wins" —
  removes it.
- **A2 — bee-pickup-handoff:56–58.** "Law that resolves into the
  harness checkout … lives in a different repo than the handoff" is
  false when the handoff lives in the harness repo itself — this
  pair's own home. The prescription (re-read rather than diff) stays
  correct either way. Tighten to "may live in a different repo than
  the handoff — when it does, re-read rather than diff."
- **A3 — bee-handoff:17–23 vs 29–38.** The continuity-law check
  requires reading the role file, but the how (`bee role show`) and
  the role-identification sources arrive a section later. A cold
  reader reads the whole skill before acting, so no failure — a
  forward pointer ("read the role file as the next section names")
  would sequence it.
- **A4 — bee-handoff:59.** "Scoped tidy authority" is a coined
  compound with exactly one hit repo-wide. The writing standard bars
  invented compounds; the sentence's context carries its meaning, so
  this is a wording fix, not a failure: "without per-step keeper asks
  (authority scoped to the handoff file and the session memory's
  standing sections); keeper-gated surfaces stay gated."
- **A5 — graduation candidate (scripts-first, informational).** The
  pickup's law-recheck — date the handoff, list law files changed
  since — is deterministic work wrapped in prose conditions. Not a
  failure now (commands explicit, no script restated), but if a third
  skill needs the same recheck, graduate it to a `bee` subcommand
  rather than pasting the conditions again.
- **A6 — bee-pickup-handoff:12 vs 4.** "git pull --rebase before
  reading anything" collides mildly with the skill's own header
  ("Read `../../GLOSSARY.md` … first"): the glossary read is
  skill-bootstrap, the pull is repo currency, and neither blocks the
  other — scoping the pull line to "before reading any repo state"
  would remove the friction. (The keeper's read-handoff-first
  preference, recorded as not-fixed in the skilltest evidence, is
  covered by user-instructions precedence and needs no skill change.)
- **A7 — keeper visibility.** Show the keeper the carve-out sentence
  (bee-handoff:21–23) in the next report. It is the text that decides
  role-law-vs-keeper-direction precedence; it is consistent with the
  project-orchestrator role file and keeper supremacy, and keeper
  visibility is cheap insurance.

## Law-touch statement

**The drafts do not touch law; keeper sign-off is not required.** The
revision documents behavior already recorded elsewhere — central role
resolution (the P12 plan's task-7 direction, `docs/adoption.md`,
`docs/guidance/how-to-be-a-bee.md`) and the boot-chain/memory-sync
rules (AGENTS.md's context-management law and the glossary `handoff`
entry) — and adds one precedence sentence, the keeper-directed
carve-out (bee-handoff:21–23), which applies established hierarchy
(keeper supremacy per the glossary `keeper` entry; the
project-orchestrator role file's own carve-out) rather than creating a
new standing rule: no current role's effective law changes
(power-planner permits mid-work handoffs; project-orchestrator permits
keeper-directed pauses). The pre-existing "scoped tidy authority"
sentence asserts only writes to agent-owned session memory, consistent
with the memory-ownership law, and was not revised in this window.
A7 recommends showing the carve-out to the keeper anyway; that is
visibility, not a sign-off requirement.

Role: project-orchestrator

## Ruling on findings 2 and 3 (keeper, 2027-01-02)

Accept-as-is. Recorded reason: P13 (queued, keeper ruling 2027-01-02 /
IN-031) retires and rewrites the handoff pair — bee-handoff shrinks,
bee-pickup-handoff drops the handoff read — so the duplicated rules die
with the pair; the glossary canonical-home work lands better inside
P13's machinery than as a mid-task scope extension here. Finding 1 was
fixed at commit 12493aa (previous-handoff role source). Ruling recorded
beside the findings per the review skill's dispute clause.

# Plan: P11 — semi-autonomous loop build (relay, levels, stop-and-ask, dispatch, handoffs retired)

**Date:** 2027-01-02
**Design doc:** `.hivemind/designs/2026-11-01-pp-automation-levels.md` (amended 2027-01-02) · `.hivemind/designs/2027-01-02-pp-read-only-boundary.md` §1/§4/§6b/§7 · `.hivemind/designs/2027-01-02-harness-dispatch-policy.md` · `.hivemind/designs/2027-01-02-handoffs-retired.md`
**Validation level:** phase (every task runs the full suite; merge = phase close as usual)
**Detail:** full for law text, CLI strings, tables, and new-file content (subagents implement cold); shape-only for large `bin/bee.js` functions, each with a named spike step — the implementer works in-repo with the named existing functions as patterns (`cmdInbox` router, `cmdRole`, `cmdPhase` dispatchers) and the review gate checks the result.
**Reviewed:** bee-plan-review passed 2027-01-02 (two cold dispatches: round 1 found 4 must-fix + 8 should-fix, all fixed; round 2 re-verified all 11 fixes and filed 3 should-fixes, fixed in this pass; verdict PASS). The one standing mechanical finding (bee-review SKILL.md:53) is waived below with a recorded reason.

**Mechanical waiver (recorded):** plan-checks flags `currently
running…` in `skills/loop/bee-review/SKILL.md:53`. That string is
the skill's own quoted DEFINITION of status prose (the rule's
definition text), not status residue; this plan only inserts one
law line there and does not touch that sentence. Waived.

<!-- machine
phase: P11
validation: phase
state-source: checkboxes below
targets:
  - bin/bee.js (modify)
  - tests/bee-inbox.test.mjs (modify)
  - tests/bee-level.test.mjs (create)
  - tests/bee-dispatch.test.mjs (create)
  - tests/bee-ping.test.mjs (create)
  - tests/bee-init.test.mjs (modify)
  - skills/thinking/bee-stop-and-ask/SKILL.md (create)
  - skills/loop/bee-loop/SKILL.md (modify)
  - skills/loop/bee-verify/SKILL.md (modify)
  - skills/loop/bee-review/SKILL.md (modify)
  - skills/loop/bee-plan-review/SKILL.md (modify)
  - skills/skilldev/bee-skill-tester/SKILL.md (modify)
  - skills/thinking/bee-argue/SKILL.md (modify)
  - skills/thinking/bee-relay/SKILL.md (modify)
  - roles/project-orchestrator.md (modify)
  - roles/power-planner.md (modify)
  - skills/thinking/bee-handoff/SKILL.md (modify)
  - skills/thinking/bee-pickup-handoff/SKILL.md (modify)
  - AGENTS.md (modify)
  - skills/GLOSSARY.md (modify)
  - docs/adoption.md (modify)
  - .hivemind/designs/2027-01-02-pp-read-only-boundary.md (modify)
checks:
  - id: task-1
    cmd: node --test tests/bee-inbox.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-inbox.test.mjs]
  - id: task-2
    cmd: node --test tests/bee-inbox.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-inbox.test.mjs]
  - id: task-3
    cmd: node --test tests/bee-level.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-level.test.mjs]
  - id: task-4
    cmd: node --test tests/bee-dispatch.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-dispatch.test.mjs]
  - id: task-5
    cmd: node --test tests/bee-ping.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-ping.test.mjs]
  - id: task-6
    cmd: node --test tests/bee-init.test.mjs
    expect: exit 0
    files: [bin/bee.js, tests/bee-init.test.mjs]
  - id: task-7
    cmd: grep -q "bee-stop-and-ask" skills/thinking/bee-stop-and-ask/SKILL.md && grep -q "bee-stop-and-ask" skills/loop/bee-loop/SKILL.md && grep -q "bee-stop-and-ask" skills/loop/bee-verify/SKILL.md && grep -q "bee-stop-and-ask" skills/loop/bee-review/SKILL.md
    expect: exit 0
    files: [skills/thinking/bee-stop-and-ask/SKILL.md, skills/loop/bee-loop/SKILL.md, skills/loop/bee-verify/SKILL.md, skills/loop/bee-review/SKILL.md]
  - id: task-8
    cmd: node bin/bee.js dispatch check
    expect: exit 0
    files: [skills/loop/bee-loop/SKILL.md, skills/loop/bee-plan-review/SKILL.md, skills/loop/bee-review/SKILL.md, skills/loop/bee-verify/SKILL.md, skills/skilldev/bee-skill-tester/SKILL.md, skills/thinking/bee-argue/SKILL.md]
  - id: task-9
    cmd: grep -qi "never edit the level" roles/power-planner.md && grep -qi "never edit the level" roles/project-orchestrator.md && grep -q "role-gated" skills/thinking/bee-relay/SKILL.md && grep -q "bee inbox relay" roles/project-orchestrator.md
    expect: exit 0
    files: [roles/project-orchestrator.md, roles/power-planner.md, skills/thinking/bee-relay/SKILL.md]
  - id: task-10
    cmd: bash scripts/structure-check.sh .
    expect: exit 0
    files: [skills/thinking/bee-handoff/SKILL.md, skills/thinking/bee-pickup-handoff/SKILL.md, AGENTS.md, skills/GLOSSARY.md, roles/project-orchestrator.md, roles/power-planner.md]
  - id: task-11
    cmd: grep -c "## Levels" docs/adoption.md
    expect: exit 0
    files: [docs/adoption.md]
suite: node --test tests/*.test.mjs
task-1: done 2027-01-02T22:25:25+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task1-verify-r2.md
task-2: done 2027-01-02T22:34:12+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task2-verify-r2.md
task-3: done 2027-01-02T22:42:32+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task3-verify-r2.md
task-4: done 2027-01-02T22:45:09+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task4-verify-r2.md
task-5: done 2027-01-02T23:02:08+11:00 by bee record: /home/saphron/BeeHarness-task-inbox-lifecycle/.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task5-verify-r1.md
task-6: done 2027-01-02T23:04:15+11:00 by bee record: /home/saphron/BeeHarness-task-inbox-lifecycle/.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task6-verify-r1.md
task-7: done 2027-01-02T23:52:06+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task7-verify-r2.md
task-8: done 2027-01-02T23:52:06+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task8-verify-r2.md
task-9: done 2027-01-02T23:52:06+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task9-verify-r2.md
task-10: done 2027-01-02T23:52:06+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task10-verify-r2.md
task-11: done 2027-01-02T23:52:06+11:00 by bee record: .hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task11-verify-r2.md
-->

Corpus context (scripts/plan-census.sh over `.hivemind/plans` + `.hivemind/logbook`):
plans 12 (5 headerless), logbook files 220, role-machine lines 148,
verdict-line 159 (61 missing). This plan is the 13th; headered;
verdict lines land with the loop's own records, not this file.

**The two design tensions, resolved up front:** (1) the boundary
design (§1, "Own continuity surfaces stay writable") names
`.pi/handoff-power-planner.md` as a PP continuity surface; handoffs-
retired deletes handoff files. The P11 row picks the boundary design
up first — task 10 amends that §1 line as part of retirement. (2)
The dispatch and handoffs designs' Feeds route their builds to P13;
the P11 phase row (keeper 2027-01-02: "these belong to P11, not
P13") supersedes — the phase row is the when/next surface and this
plan follows it. No design change needed; recorded so review sees
both.

---

## Task 1: inbox lifecycle — pure-read `--for`, `take`, `edit`

**Files:** modify `bin/bee.js` (inbox functions: `cmdInbox` ~1719,
`inboxList` ~1848, `INBOX_FIELDS` ~1560, usage block ~1564–1585),
`tests/bee-inbox.test.mjs`
**Depends on:** nothing
**Provides:** `bee inbox take <id>`; `bee inbox edit <id> --text
<text>`; `bee inbox list --for <role>` writes nothing (pure read)

- [x] Step: spike — read the current `--for` implementation in
  `inboxList` (~1848; the marking writes `it.state = 'taken'` AND
  `it.taken = <stamp>` at ~1909) and the `taken`/`state` fields in
  `INBOX_FIELDS`. Confirm the state machine: `state: open → taken →
  done`; note that nothing READS `state === 'taken'` today (only
  `open` and `done` are read), and old stores carry `state: taken`
  items. `take` (below) must set BOTH the field and `state: 'taken'`,
  preserving the documented machine.
- [x] Step: make `list --for` a pure read — remove the taken-marking
  side effect entirely (the state+field write at ~1909). The `taken`
  field STAYS in `INBOX_FIELDS` and on items (old stores carry it;
  `take` writes it — step below). Update the now-false `--for` usage
  line in the inbox usage block (~1573: "a --for read marks matching
  open items taken (no claim command this phase)") to the new truth,
  e.g. `--for <addressee>  filter by addressee; a pure read (claim
  with bee inbox take <id>)`.
- [x] Step: add `bee inbox take <id>` — sets `taken: <ISO date>` on
  an `open` item; error on unknown id, on already-done, on
  already-taken (message names who holds it by date, not by role —
  the store has no role on `taken`). Usage line added to the inbox
  usage block.
- [x] Step: add `bee inbox edit <id> --text <text>` — allowed ONLY on
  an `open` item with `taken: -` (unread): updates `text`, bumps
  `opened` date. Error messages: done item → `edit: <id> is done —
  closed items do not edit`; taken item → `edit: <id> is taken
  (<date>) — resolve or re-file instead`.
- [x] Step: tests in `tests/bee-inbox.test.mjs` — minimum 6 new:
  (a) `--for` read leaves `taken: -` and the store byte-identical;
  (b) `take` sets the date AND `state: taken`, and is
  idempotent-error on second take;
  (c) `take` on done → nonzero; (d) `edit` on open-unread updates
  text; (e) `edit` after take → nonzero; (f) `edit` on done →
  nonzero. Rewrite the two existing tests asserting the marking
  side effect — "list --for stamps matching open items taken"
  (~line 261) becomes the pure-read assertion (a); "list --for
  --check withholds the stamp" (~line 277) asserts `--check` writes
  nothing and take does the stamping.
- [x] Step: run `node --test tests/bee-inbox.test.mjs` — all green;
  then full suite `npm test` — all green.
- [x] Commit: `inbox: pure-read --for, add take and edit`

Task 1 notes: post-fix re-review WAIVED — fixes are the reviewer's own suggested one-liners applied near-verbatim (take/edit message completion, state-open guard); fix-round verify r2 re-ran the suite the reviewer probed (445/445). Also dropped one bogus r1-adjacent verify entry written from the wrong worktree (main checkout cwd slip), replaced by r2.

## Task 2: relay form — `bee inbox relay`

**Files:** modify `bin/bee.js` (`inboxAddItem` ~1733, usage block),
`tests/bee-inbox.test.mjs`
**Depends on:** task 1
**Provides:** `bee inbox relay <addressee> <record-path> --row
<phase> [--note <one line>]` — the enforced content-not-instructions
form

- [x] Step: add the `relay` subcommand to `cmdInbox`. It composes the
  item text mechanically — the sender cannot inject gates, timing,
  or recipient state because the form is built from exactly three
  parts:
  ```js path=bin/bee.js shape-only
  // bee inbox relay <addressee> <record-path> [--row <phase>] [--note <one line>]
  // text = `[<note || 'relay'>] · record: <resolved path> · row: <row || '-'>`
  // origin defaults to the sending role's inbox convention (existing --origin flag)
  ```
  `record-path` must exist on disk (`fs.existsSync`) — a relay to a
  nonexistent record exits nonzero: `relay: no such record <path>`.
  `--row` defaults to `-`. Nothing else is accepted: no positional
  free text beyond the note flag.
- [x] Step: usage block gains `bee inbox relay <addressee>
  <record-path> [--row <phase>] [--note <line>] — content, never
  instructions: what, path, row`.
- [x] Step: tests (≥ 3): relay composes the exact three-part text;
  nonexistent record → exit nonzero; relay item shows in
  `list --for <addressee>` and is closable with `done --note
  <record>` (the resolver-closes flow).
- [x] Step: `node --test tests/bee-inbox.test.mjs` green; full suite green.
- [x] Commit: `inbox: relay subcommand with enforced form`

Task 2 notes: review r1 CHANGES-REQUESTED with one should-fix (unguarded storePathOf leaked an undefined error outside a repo) — fixed with the reviewer's own suggested two-liner + a regression test; fix-round verify r2 re-ran the suite; post-fix re-review WAIVED per the near-verbatim rule.

## Task 3: `bee level` — read and validate only

**Files:** modify `bin/bee.js` (new `cmdLevel` + dispatch in `run()`
next to the other commands at ~131–184), create
`tests/bee-level.test.mjs`
**Depends on:** nothing
**Provides:** `bee level` / `bee level [--repo <dir>]` — prints and
validates the repo's level; no write command exists anywhere

- [x] Step: `cmdLevel` reads `.hivemind/config.toon` via the existing
  `readConsumerOverrides` (~3322; already returns `{ level, gates }`
  with `{ err }` on bad config). Output:
  `bee level: <LEVEL> · gates: <gate list> · repo <root>`.
  Validation: level must be one of `L0`/`L1`/`L2`; anything else →
  exit 1 with `bee level: invalid level '<x>' in <path> — one of
  L0/L1/L2; the keeper edits the config by hand`. Missing config →
  exit 1: `bee level: no config at <path> — run bee init`. A valid
  read exits 0. `--repo <dir>` selects the repo (same seam as
  `--repo` elsewhere); default cwd.
- [x] Step: dispatch in `run()` and a `bee level` line in the main
  usage text (~82 area).
- [x] Step: tests in `tests/bee-level.test.mjs` (≥ 4): valid L0 read
  (this repo's own config via `--repo` fixture copy); L1/L2 accepted;
  invalid level → exit 1 with the fix-it line; missing config →
  exit 1. Plus the negative-existence test: grep the `cmdLevel`
  function body for `atomicWrite|writeMachine|writeInbox` and
  expect 0 — `bee level` must have no write path. (Init's scaffold
  write of `level :: L1` via CONSUMER_CONFIG_DEFAULT is sanctioned
  by the design — "scaffolded by init once" — and is not `bee
  level`'s; the invariant under test is that the level COMMAND
  never writes.)
- [x] Step: `node --test tests/bee-level.test.mjs` green; full suite green.
- [x] Commit: `add read-only bee level command`

Task 3 notes: review r1 CHANGES-REQUESTED — must-fix usage-line placement (level line split the worktree stanza; moved below it) + 5 cheap items (double-prefix stripped; cmdLevel moved below readConsumerOverrides so the doc comment reattaches; write-helper regex extended; fixture-copy nit waived — equivalent coverage). Worktree-cwd semantics (reads the main checkout's config — repo-level dial, keeper hand-edits main) recorded as intended here rather than changed. Fix-round verify r2 in the worktree; re-review WAIVED per the near-verbatim rule.

## Task 4: `bee dispatch` — the model allow-list

**Files:** modify `bin/bee.js` (new `cmdDispatch` + dispatch in
`run()`), create `tests/bee-dispatch.test.mjs`
**Depends on:** nothing
**Provides:** `bee dispatch <task-type>`, `bee dispatch list`,
`bee dispatch check`; the DISPATCHES table constant later tasks cite

- [x] Step: constant table (verbatim from the dispatch design —
  primary, thinking option, backup; backup provider differs from
  primary; backup used once, only on primary unavailability):
  ```js path=bin/bee.js
  const DISPATCHES = {
    implement:   { model: 'zai/glm-5.3-flash', thinking: 'medium',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
    verify:      { model: 'zai/glm-5.3-flash', thinking: 'low',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
    'skill-test': { model: 'zai/glm-5.3-flash', thinking: 'medium',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
    argue:       { model: 'zai/glm-5.3-flash', thinking: 'medium',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
    'plan-review': { model: 'zai/glm-5.3-flash', thinking: 'high',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
    review:      { model: 'zai/glm-5.3-flash', thinking: 'high',
                   backup: 'openrouter/moonshotai/kimi-k3.2-flash' },
  };
  ```
- [x] Step: `bee dispatch <task-type>` prints
  `bee dispatch: <type> · model <primary> · thinking <t> · backup
  <backup> (once, only on primary unavailability)`; unknown type →
  exit 1 listing the six valid types. `bee dispatch list` prints all
  six rows. `bee dispatch check` validates every entry (model
  strings non-empty, thinking ∈ {low, medium, high}, backup's
  provider prefix differs from primary's) and prints
  `bee dispatch: check — 6 type(s) ok` exit 0; any failure names the
  type and exits 1.
- [x] Step: classify the Paseo spawn credit error for callers:
  export a helper `isCreditExhausted(errText)` — true when the text
  matches `/out of credit|insufficient (credit|quota)|402/i` — so
  the loop skills' retry rule (task 8) has one deterministic test.
- [x] Step: tests (≥ 4): each subcommand's exact output shape; unknown
  type exits 1; `check` passes on the shipped table; a corrupted
  table (test mutates nothing — instead assert `check` logic via a
  second fixture table if the function takes one, else skip; the
  shipped table passing IS the contract) ; `isCreditExhausted`
  matches the three shapes and rejects ordinary failures.
- [x] Step: `node --test tests/bee-dispatch.test.mjs` green; full suite green.
- [x] Commit: `add bee dispatch model allowlist`

## Task 5: `bee ping <role>` — resolution + self-identifying send

**Files:** modify `bin/bee.js` (new `cmdPing` + dispatch), create
`tests/bee-ping.test.mjs`
**Depends on:** task 1 (relay items exist to point at)
**Provides:** `bee ping <role> <inbox-id>`

- [x] Step: spike — read `docs/research/paseo-session-messaging.md`
  for the exact `paseo` CLI surface installed on this machine
  (`paseo ls --json`, `send --prompt-file`, `run`, steer-by-default
  semantics). Confirm flag names against `paseo --help` output —
  the research doc is from 2026-11-01; the implementation follows
  the installed binary, and any drift is recorded in the task's
  commit message.
- [x] Step: `cmdPing(role, id)`: resolve the role to a peer — accept
  the role names (`power-planner`, `project-orchestrator`,
  `keeper-secretary`) and their Paseo labels; resolution runs
  `paseo ls --json` (spawned, parsed). Self-identification: `--from
  <role>` when given; otherwise resolve from the active session file
  — exactly one `.hivemind/sessions/<role>.md` in the consumer repo
  names the sender role; zero or several → require `--from` (error:
  `bee ping: cannot self-identify — pass --from <role>`). Peer not
  found → exit 1:
  `bee ping: no running session for <role> — at L1 the keeper keeps
  the tabs open; start it, or use paseo run with the role's wake
  line (L2 spawn-on-demand is not L1's)`. Peer found: write the
  prompt file `<machineDirOf()>/ping-<id>.txt` with first line
  `ping from <self role>: you have an item <id> in your inbox (bee
  inbox list --for <addressee>)` and spawn `paseo send <peer>
  --prompt-file <file> --behavior steer` — steer pinned explicitly
  so the semantics never depend on the invoker (a person invoking
  ping outside an agent session would otherwise default to
  interrupt; installed paseo 0.23.3 supports `--behavior`). Print
  the send result line. `--from <role>` overrides self-
  identification (for the keeper-relayed case).
- [x] Step: tests (≥ 3, no live Paseo in CI): resolution failure path
  with a stubbed `paseo` on PATH (a fixture script that exits 1 →
  the no-session message); prompt-file composition (stub captures
  argv, test asserts the file's first line names the sender and the
  id); successful send path via the stub printing a fake send
  confirmation.
- [x] Step: `node --test tests/bee-ping.test.mjs` green; full suite green.
- [x] Commit: `add bee ping relay sender`

Task 5 notes: review r1 CHANGES-REQUESTED — blocking: the no-paseo test prepended PATH instead of replacing it, so on a shell with ~/.local/bin it reached the REAL daemon and could send a real steer (fixed: PATH replaced); should-fixes all applied from the reviewer's own suggestions (--no-wait on send; closed/archived sessions filtered before first-match; separator-normalized matching so "Keeper Secretary" names resolve against the hyphenated needle — real paseo 0.23.3 has no label field, names carry roles; --machine documented in usage; self-ID resolves git toplevel; orphaned isCreditExhausted comment moved). Default machine-dir write judged acceptable per the plan's <machineDirOf()> spec. Its genuine verify record lives on the task branch (worktree .hivemind/logbook/task5-verify-r1.md) and reaches main at merge.

PROCESS INCIDENT (all tasks, recorded honestly): every earlier verify record for tasks 1-5 in main was a wrong-worktree run — `--plan ../BeeHarness/...` pointed bee verify at main's tree, so even the PASS records tested main's code, not the task work. All five tasks re-verified in the worktree with the worktree-relative plan path (r1 records, committed on the task branch); main-checkout verify records deleted as false evidence. Task 4's review blocking item was this same record incident — code itself clean.

## Task 6: init detects `bee` off PATH

**Files:** modify `bin/bee.js` (cmdInit output, after the settings
step ~648 area), `tests/bee-init.test.mjs`
**Depends on:** nothing
**Provides:** the PATH-gap diagnostic

- [x] Step: on every init (both modes), check whether the `bee`
  launcher resolves on PATH **as a non-login shell sees it**:
  spawn `sh -c 'command -v bee'` with a stripped env whose PATH is
  the probe list. The probe list is `BEE_PROBE_PATH` from the
  environment when set, else the fixed daemon list
  `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`
  (the Paseo daemon's PATH is the real-world case) — the env
  override is the test seam. If unresolved,
  print after the settings line:
  `bee init: note — 'bee' is not on PATH for non-login shells (the
  Paseo daemon's PATH skips ~/.local/bin); fix: symlink
  ~/.local/bin/bee into /usr/local/bin, or add ~/.local/bin to the
  daemon's PATH`. Diagnostic only — never affects exit codes.
- [x] Step: tests (≥ 2): with `BEE_PROBE_PATH` pointing at a temp
  dir containing a fake `bee` script → no note; with
  `BEE_PROBE_PATH` pointing at an empty temp dir → note printed,
  exit code unchanged (both cases driven through the seam so the
  tests never depend on machine-global PATH state; a separate
  grep asserts the default constant list is present in the
  source).
- [x] Step: `node --test tests/bee-init.test.mjs` green; full suite green.
- [x] Commit: `init detects bee off PATH for non-login shells`

## Task 7: stop-and-ask skill + invocation lines

**Files:** create `skills/thinking/bee-stop-and-ask/SKILL.md`; modify
`skills/loop/bee-loop/SKILL.md`, `skills/loop/bee-verify/SKILL.md`,
`skills/loop/bee-review/SKILL.md`
**Depends on:** task 3 (`bee level` exists to be cited)
**Provides:** the bee-stop-and-ask skill; one invocation line at the
named steps of each loop skill

- [x] Step: write the skill. House structure (front matter `kit:
  thinking`, name, description), plain language. Content:
  ```markdown path=skills/thinking/bee-stop-and-ask/SKILL.md shape-only
  ---
  kit: thinking
  name: bee-stop-and-ask
  description: The stop-and-ask check — whether the current moment
  needs the keeper or can move agent-side. Reads the repo's level
  from .hivemind/config.toon. Use at the named decision points of
  bee-loop, bee-verify, and bee-review.
  ---
  # bee-stop-and-ask
  (body: read `bee level` first; then the decision table below)

  ## The question
  Am I about to cross a gate, or is this inside the ratified design?

  ## The gates (every level)
  SOUL/identity changes · irreversible acts (deletion, publishing,
  spending) · direction changes beyond the ratified design ·
  anything the repo's config names in `gates ::`.
  A gate → stop for the keeper at EVERY level. Never a relay.

  ## Not a gate — act by level
  | level | what happens |
  |---|---|
  | L0 | an ask_user card to the keeper (current law) |
  | L1 | a relay item to PP — `bee inbox relay power-planner <record> --row <phase>` + `bee ping power-planner <id>`; PP answers or escalates |
  | L2 | same as L1, plus digests to the keeper; above the risk threshold → wait for the keeper (the judge slot is named, not built) |

  ## The two failure shapes this skill stops
  (verbatim from the read-only boundary design §6, one line each:)
  claiming or acting on another agent's state from memory instead
  of from the store; putting gates, timing, or recipient state in
  a relay — relays carry what, path, row.
  ```
  Full prose follows the writing standard (`docs/WRITING-STANDARD.md`);
  the block above is the required skeleton — the implementer writes
  it out with the standard's completeness, keeping the table rows
  and gate list verbatim.
- [x] Step: invocation lines (the "hooks" — law text, no pi hook
  code). Insert ONE line at each named step, same wording in all
  three skills:
  `At this step run the bee-stop-and-ask check: gates → the keeper;
  otherwise act by the repo's level (bee level).`
  Insertion points — bee-loop: end of "The cycle, per task" (before
  States); bee-verify: end of "Run the command" (before "Judgment
  you keep"); bee-review: end of "What to judge" (before "Report").
  Nothing else in those skills changes.
- [x] Step: verification — the chained grep (machine check below)
  proves ≥ 1 `bee-stop-and-ask` mention in each of the four files;
  the new file's front matter carries `kit: thinking` and `name:
  bee-stop-and-ask` (grep both — nothing in the repo parses skill
  front matter automatically; structure-check validates file homes
  only, and the path `skills/thinking/bee-stop-and-ask/SKILL.md`
  matches the map).
- [x] Step: full suite green (structure-check runs in the suite).
- [x] Commit: `add bee-stop-and-ask skill and loop invocation lines`

## Task 8: dispatch one-liners in the six dispatching skills

**Files:** modify `skills/loop/bee-loop/SKILL.md`,
`skills/loop/bee-plan-review/SKILL.md`,
`skills/loop/bee-review/SKILL.md`,
`skills/loop/bee-verify/SKILL.md`,
`skills/skilldev/bee-skill-tester/SKILL.md`,
`skills/thinking/bee-argue/SKILL.md`
**Depends on:** task 4
**Provides:** the only-way-to-get-a-model law line, everywhere models are chosen

- [x] Step: insert this exact line in each of the six skills (in the
  section that dispatches — bee-loop: "The cycle, per task";
  plan-review: its "## Cold dispatch" section; bee-review/bee-verify/
  bee-skill-tester/bee-argue: their dispatch or setup sections —
  grep `dispatch` in each file to find it):
  `Subagent models come only from the allow-list: run \`bee dispatch
  <task-type>\` (implement, verify, skill-test, argue, plan-review,
  review); the backup is once, on primary unavailability only; two
  empty results = stop and escalate. The Record step logs \`model:\`
  and \`thinking:\` — a record without them is not evidence.`
- [x] Step: LAUNCH-CWD CHECK (IN-029, the fourth launch fix) — in
  bee-loop's dispatch section, immediately after the model line,
  add: `After the agent spawns, verify its observed launch cwd (from
  its first report or `pwd` in the dispatch transcript) is the task
  worktree named in the brief before implementation proceeds —
  prompt-only cd instructions are not isolation. The Record step
  logs the observed cwd; a mismatch stops implementation and re-
  dispatches.` This is the scripted launch-cwd check the design's
  determinism split assigns; the judgment (is the report genuine)
  stays with the loop.
- [x] Step: Record-step evidence rule lands with the same line (it is
  the line's last sentence) — IN-022's "empty reviewer output is
  failed evidence" is the `two empty results` clause; bee-review and
  bee-plan-review get one extra sentence in their report sections:
  `An empty reviewer result is failed evidence, never a pass — one
  bounded retry, then the round fails.` (bounded retry: two empty
  results total, then stop — per the dispatch design rule 6.)
- [x] Step: verification — `grep -l "bee dispatch"` returns all six
  files; `node bin/bee.js dispatch check` exits 0 (the table the
  skills cite is valid).
- [x] Step: full suite green.
- [x] Commit: `dispatch policy lines in the six dispatching skills`

## Task 9: relay + level law lines in bee-relay and both role files

**Files:** modify `skills/thinking/bee-relay/SKILL.md`,
`roles/power-planner.md`, `roles/project-orchestrator.md`
**Depends on:** tasks 2, 3
**Provides:** the role-gated relay law (R-amendments)

- [x] Step: bee-relay gains one law paragraph as a NEW section (the
  skill has no enforced-template section today; this creates it),
  scoped to the inbox relay item so it cannot contradict the
  existing keeper-passed relay-block contract (numbered items,
  self-contained context, as-of stamp, the what-to-do line stay for
  that artifact):
  ```markdown path=skills/thinking/bee-relay/SKILL.md
  ## Relay form is enforced (2027-01-02)

  The INBOX RELAY ITEM — the agent-to-agent L1 relay, not a relay
  block at all (neither the gated nor the ambient form of the
  contract above) — is one line, the durable
  record's path, and the row that links it — no gates, no timing,
  no description of the recipient, no scope text. An item is read
  at an unknown time, so anything time-dependent in it is false
  when it matters. `bee inbox relay` builds the form mechanically
  (its `--note` is the one-line what — never a gate or an
  instruction); free-text items that smuggle instructions violate
  this law. At L1/L2 the relay is role-gated at design altitude,
  not keeper-gated; at L0 it stays keeper-passed.
  ```
- [x] Step: `roles/power-planner.md` — amend the relay/entry law: at
  L1/L2, PP enters via a relay item into its standing session (L0's
  never-a-subagent, keeper-opened-only stands unchanged); and one
  line in its boundaries section: `never edit the level or the gate
  list — \`bee level\` reads; the keeper edits .hivemind/config.toon
  by hand.` Place both where the existing relay and boundary lines
  live (grep `relay` and `boundaries` in the file; ≥ 2 sites).
- [x] Step: `roles/project-orchestrator.md` — amend the escalation
  law: inside a ratified design at L1/L2, PO's forks go to PP as a
  relay item (`bee inbox relay power-planner <record> --row
  <phase>` + `bee ping`), not to the keeper; appeals and the gate
  list stay the keeper's; L0 behavior (cards) unchanged; plus the
  same never-edit-the-level line in its boundaries. Grep
  `escalat` for the site.
- [x] Step: verification — `grep -c "bee inbox relay"` ≥ 1 in the PO
  role file; `grep -c "never edit the level"` ≥ 1 in both role
  files; `grep -c "role-gated"` ≥ 1 in bee-relay. Full suite green.
- [x] Commit: `relay and level law in bee-relay and role files`

## Task 10: handoffs retired

**Files:** modify `skills/thinking/bee-handoff/SKILL.md`,
`skills/thinking/bee-pickup-handoff/SKILL.md`,
`roles/power-planner.md`, `roles/project-orchestrator.md`,
`AGENTS.md`, `skills/GLOSSARY.md`, `.hivemind/designs/2027-01-02-pp-read-only-boundary.md`;
delete `.pi/handoff-project-orchestrator.md` and
`.pi/handoff-power-planner.md` (if present — grep first; they are
gitignored, so deletion is a filesystem act, not a commit act)
**Depends on:** task 9 (role files already touched — avoid edit
collisions by sequencing after it)
**Provides:** the Current-state block + wake line continuity model

- [x] Step: bee-handoff shrinks — the skill becomes: update the
  session memory's Current-state block, append the closing entry,
  print the role's wake line. Delete every step about writing
  `.pi/handoff-<role>.md` and absorbing the session into it; keep
  the continuity-law check and memory-sync step. Wake line for each
  role (constants, used by both skills):
  ```markdown path=skills/thinking/bee-handoff/SKILL.md
  WAKE LINE (project-orchestrator): "You are the project-orchestrator
  for BeeHarness (roles/project-orchestrator.md). Read
  .hivemind/sessions/project-orchestrator.md — the Current-state
  block and the last three entries — then announce your role and
  first move. Don't re-interview the keeper."
  WAKE LINE (power-planner): same shape, power-planner paths.
  WAKE LINE (keeper-secretary): same shape, keeper-secretary paths.
  ```
- [x] Step: bee-pickup-handoff drops the handoff read — boot sequence
  becomes: read the session memory (block + last three entries) →
  re-read law files changed since the last entry → verify state
  against the repo → announce role and first move. No handoff file
  is read at any step; the skill's name stays (it is the wake
  entry point).
- [x] Step: role files — each role's Continuity section gains the
  constant wake line (as above, that role's own) and loses the
  handoff-file law. Known sites: power-planner lines ~160–178
  (handoff write/read pair) → replaced by: Current-state block
  maintained in place at each decision point + the wake line +
  the L1/L2 refresh rule (`delegate harder first; if delegation
  cannot save the context, refresh once, disclosed — the successor
  is woken with \`paseo run\` of the constant wake line; a second
  refresh on the same thread without a keeper digest stops and
  digests instead`); project-orchestrator lines ~112–115 → the same
  shape, keeping the crash-recovery-not-scheduling distinction.
- [x] Step: AGENTS.md — two sites. (1) The context-management bullet
  in "Rules of engagement" (~line 121: "Context management follows
  the role file's continuity protocol — a handoff (`bee-handoff` /
  `bee-pickup-handoff`) is a same-role context refresh…") amends to
  the new model: the same-role refresh is the Current-state block
  update + entry + wake line; no handoff files exist. (2) The
  "Session memory" bullet in "Layout & continuity" (~line 170:
  `.hivemind/sessions/<role>.md — one file per active role…`)
  gains: the top block is Current state, maintained in place at
  each decision point; wake = block + last three entries; the
  constant wake line lives in each role file's Continuity section.
- [x] Step: GLOSSARY — amend the `handoff` entry (now: the shrunk
  bee-handoff act — block update + entry + wake line) and CREATE a
  `wake prompt` entry (none exists today; the term appears only
  inside the handoff entry): the constant wake line in the role
  file's Continuity section; printed on demand. Keep entries short;
  house TOON-adjacent format as the file already uses.
- [x] Step: boundary design — the §1 ("Own continuity surfaces stay
  writable") `.pi/handoff-power-planner.md` clause is dropped —
  session memory already names itself there — leaving session
  memory as PP's one continuity surface. Also adjust §4's
  foundations bullet ("the two continuity files" counts the retired
  handoff pair) to "PP's continuity file" so the live design stays
  internally consistent with the amended §1.
- [x] Step: delete the old handoff files on disk (`.pi/handoff-*.md`)
  — each role deletes its own; po deletes both if present (the PP
  one is unowned since PP's session ended). They are gitignored;
  nothing to commit for them.
- [x] Step: verification — `grep -rc "handoff-project-orchestrator\|handoff-power-planner"`
  over roles/, skills/, AGENTS.md, docs/ = 0 hits outside the
  designs' historical records; structure check green; cold-read
  test from the handoffs-retired design: a fresh context holding
  ONLY the wake line and the memory file can state role and first
  move (assert the wake lines name the memory path — grep ≥ 1).
- [x] Step: full suite green.
- [x] Commit: `retire handoffs for current-state block and wake line`

## Task 11: adoption.md levels section

**Files:** modify `docs/adoption.md`
**Depends on:** tasks 2, 3, 7 (documents what those build)
**Provides:** the shipped user-facing description of levels

- [x] Step: add `## Levels` after the roles section: L0/L1/L2
  definitions (verbatim semantics from the design), the irreducible
  gate list, `bee level` as the pure read, the keeper edits
  `.hivemind/config.toon` by hand and there is no write command,
  new consumers scaffold `level :: L1`, the relay form (`bee inbox
  relay` — what, path, row), and `bee ping` for the standing-session
  send. Same register as the rest of the file; no status prose
  (bee-plan rule 7).
- [x] Step: verification — `grep -c "## Levels"` ≥ 1; `grep -c "bee level"`
  ≥ 1; the doc's init section still matches the Task 6 behavior.
- [x] Step: full suite green (the adoption test in bee-init asserts
  doc invariants — extend it: ≥ 1 assertion that `## Levels` and
  `bee level` appear).
- [x] Commit: `adoption doc gains the levels section`

## Phase exit

`node --test tests/*.test.mjs` fully green; `node bin/bee.js dispatch
check` exits 0; residual grep `bee update\|handoff-.*\.md` over
roles/, skills/, AGENTS.md, docs/ — zero (designs exempt); structure
check green (the suite's structure-check test). Phase close per the
loop: verify → review → the keeper's decision inventory → mechanical
close. The judge stays unbuilt (named slot only, per the design); L2
spawn-on-demand (`paseo run` from `bee ping`) stays unbuilt — at L1
the error message directs the sender, and the design scopes spawning
to L2; the first real L1 repo is the keeper's call at phase end —
nothing in this plan sets any repo's level.

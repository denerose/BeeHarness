# Review: P11 task 5 — `bee ping <role>` — resolution + self-identifying send

**Role:** project-orchestrator
**Reviewer:** cold stage reviewer (bee-review dispatch, round r1)
**Plan section:** /home/saphron/BeeHarness/.hivemind/plans/2027-01-02-po-p11-semi-autonomous-loop.md — Task 5
**Verify record:** /home/saphron/BeeHarness/.hivemind/logbook/2027-01-02-po-p11-semi-autonomous-loop-task5-verify-r3.md — **on disk this record's verdict is FAIL** (see Should fix, first item)
**Work reviewed:** the uncommitted diff in /home/saphron/BeeHarness-task-inbox-lifecycle (on top of 53ade68): `bin/bee.js` (+132), `tests/bee-ping.test.mjs` (new, 122 lines) — read in full.

## Verdict

Fix first (CHANGES-REQUESTED) — the spec'd strings, flag handling,
prompt-file composition, steer pinning, and self-identification
logic are correct and re-verified, but one test can reach the real
Paseo daemon on this machine (with a real send as the consequence),
and the send's wait/timeout interaction misreports delivered nudges
as failures.

## Blocking

- `tests/bee-ping.test.mjs:30-38` with `63-70` — the "no paseo on
  PATH" test does not remove paseo from PATH: `withPath` PREPENDS
  the fixture dir (`process.env.PATH = dir + path.delimiter + old`)
  and keeps the real PATH, so `spawnSync('paseo', …)` still resolves
  the real binary whenever the suite runs from a shell with paseo on
  PATH — and paseo 0.23.3 is installed at
  /home/saphron/.local/bin/paseo (probed: with the prepended empty
  dir present, `spawnSync('paseo', ['--version'])` resolves and
  answers 0.23.3). On such a PATH the test runs the real
  `paseo ls --json` against the live daemon; the live agent list
  contains "You are the power-planner (PP) for BeeHarness…" (idle),
  so resolution succeeds and cmdPing proceeds to a real
  `paseo send <id> --prompt-file … --behavior steer` — injecting a
  bogus "ping from project-orchestrator: you have an item IN-1…"
  message into the live power-planner session — and only then does
  the assertion fail (it expects exit 1 / "cannot run paseo").
  That is a real-world side effect from the test suite plus
  nondeterminism, violating the plan's "no live Paseo in CI".
  Suggested fix: in that one test, REPLACE the PATH instead of
  prepending (`process.env.PATH = dir;` — the fixture dir with no
  paseo — restored in the finally), so paseo is ENOENT everywhere,
  deterministically.

## Should fix

- Verify records — no valid PASS record exists for task-5 on disk:
  all three records (r1, r2, r3) are FAIL wrong-worktree runs
  ("Could not find 'tests/bee-ping.test.mjs'", run from the main
  checkout where the file does not exist); the dispatch brief said
  "r1/r2 test-shim bug, r3 PASS", which does not match the records.
  The task-5 plan boxes are unticked (consistent), but before
  task-5 closes, re-run bee-verify in the worktree and keep the
  PASS record.
- `bin/bee.js:3681-3683` with `3584-3586` — the send blocks and can
  misreport a delivered nudge as a failure: `paseo send` waits for
  the receiving agent's turn to end by default (installed 0.23.3
  `send --help`: "--no-wait Return immediately without waiting for
  completion"), and `paseoRun` caps spawnSync at 30 s. A ping that
  steers into a busy peer's running turn hits the cap, the child is
  killed, and cmdPing prints `send failed: …` exit 1 even though
  the nudge was delivered and the peer will process it. Suggested
  fix: append `'--no-wait'` to the send argv (supported by the
  installed binary) — the ping's job ends when paseo accepts the
  message.
- `bin/bee.js:3606-3610` — resolution ignores agent status:
  `paseo ls --json` lists closed sessions too (the live daemon
  currently shows two closed keeper-secretary agents), and `find`
  returns the first name match, so a closed session can win over
  the live one and the ping goes to a dead session instead of
  reporting "no running session" (the L1 contract's whole point).
  Suggested fix: filter candidates before the find, e.g.
  `.filter((a) => a.status !== 'closed' && a.status !== 'archived')`.
- `bin/bee.js:3606-3612` — `keeper-secretary` cannot resolve under
  observed naming: real sessions carry no `label` string field
  (installed 0.23.3 emits `labels`, an object — empty for the role
  sessions; the test shim's `label` fixture models a field the real
  binary does not emit), so matching rides on `name`, and the live
  KS sessions are named "keep secretary" / "Keeper Secretary"
  (space form) — the needle `keeper-secretary` (hyphen) never
  matches, so `bee ping keeper-secretary` will report "no running
  session" even with the tab open. Suggested fix (either): collapse
  separators on both sides before comparing
  (`v.toLowerCase().replace(/[-_ ]+/g, '-')`), or have the keeper
  start the KS tab with the hyphenated role string in its wake
  line's first line (the daemon takes the prompt's first line as
  the name). Per the plan's Task 5 spike step, record this
  labels-drift in the task-5 commit message when committing.
- `bin/bee.js:121` — the usage line omits the accepted `--machine
  <dir>` flag: sibling machine-store commands document it
  (bin/bee.js:80 init, bin/bee.js:101 suggest), and `--machine` is
  load-bearing here — it is how the tests keep prompt files off the
  real ~/.bee and how a caller redirects them. Suggested fix:
  `bee ping <role> <inbox-id> [--from <role>] [--machine <dir>] —
  relay nudge`.
- `bin/bee.js:3629` — self-identification only works from the repo
  root: `pingSelfRole` reads `process.cwd()/.hivemind/sessions`, so
  invoking bee from a subdirectory of the consumer repo fails
  self-identification ("no .hivemind/sessions/ here") and demands
  `--from` even when exactly one role session file exists in the
  repo. Sibling commands resolve the repo root via
  `git rev-parse --show-toplevel` (bin/bee.js:3376, 4027).
  Suggested fix: resolve the root the same way before joining
  `.hivemind/sessions` (fall back to cwd outside a repo).
- `bin/bee.js:3568-3570` — the two-line comment describing
  `isCreditExhausted` ("The dispatch design's plan-time work:
  classify a Paseo spawn's out-of-credit error…") now sits directly
  above the bee-ping section header: the ping block was inserted
  between the comment and its function (isCreditExhausted is at
  bin/bee.js:3698, ~130 lines below its own comment), so the
  dispatch comment reads as introducing ping. Suggested fix: move
  the comment down to the function.

## Notes

- Default machine dir: `cmdPing` without `--machine` writes
  `ping-<id>.txt` into the real ~/.bee (machineDirOf default,
  bin/bee.js:242-244 and 3671). Judged acceptable — this matches the
  plan's own spec (`<machineDirOf()>/ping-<id>.txt`), and a real
  relay nudge legitimately writes its prompt file in the tool's
  machine store (~/.bee already holds registry.toon and
  suggestions/); the file is the input to `paseo send --prompt-file`.
  No guard needed; documenting `--machine` (Should fix above)
  covers discoverability. Files accumulate one per distinct inbox id
  (same id overwrites) and are never cleaned — acceptable as a
  light audit trail; no action demanded. No `ping-*.txt` files
  existed in the real ~/.bee at review time.
- Spec'd strings all verified verbatim: the no-peer message (L1
  guidance, bin/bee.js:3613-3616); the prompt first line
  (`ping from <role>: you have an item <id> in your inbox (bee
  inbox list --for <role>)`, bin/bee.js:3672-3673 — asserted exactly
  by the test); `--behavior steer` pinned (bin/bee.js:3682) —
  confirmed load-bearing against installed 0.23.3 (`send --help`:
  from a person the default is interrupt); the self-identification
  error messages all contain the spec'd "cannot self-identify —
  pass --from <role>" core.
- Edge probes: one or three positionals → exit 1 "expected <role>
  <inbox-id>"; unknown role as positional or as `--from` → exit 1
  listing the three roles; missing flag value and unknown flag →
  exit 1 (parseArgs strict); bare `bee ping` → exit 1.
- The CLI surface matches the installed binary (paseo 0.23.3:
  `ls --json`, `send <id> --prompt-file <path> --behavior steer`
  all confirmed via `--help`), satisfying the plan's spike-step
  requirement; the one drift (label vs labels) is the
  keeper-secretary item above.

Evidence base this review ran itself, all in the task worktree
against the uncommitted diff: `node --test tests/bee-ping.test.mjs`
(6/6 pass, exit 0 — with the caveat that the "no paseo" test's
greenness depends on the runner's PATH not containing paseo; see
Blocking) and `node --test tests/bee-dispatch.test.mjs` (6/6); full
suite `npm test` (467/467 pass). Read-only probes against the live
daemon: `paseo ls --json` (13 agents — status/labels/name shapes
cited above) and `paseo send --help` / `--version`; no message was
ever sent by this review. Claim-vs-record: task-5 boxes unticked in
both checkouts' plans, no task-5 done line — no plan-state
violation; the record situation is the Should fix above.
